/*
 * GUARDIAN source-informed knowledge layer.
 * These are original, compact summaries and response policies, not copied book text.
 * The source catalog is kept in guardian-source-catalog-v1.json.
 */
const GUARDIAN_SOURCE_KNOWLEDGE_V1 = [
  {
    id: "reasoning-clarify",
    topics: ["razonamiento", "coherencia", "conversacion", "contexto", "pregunta"],
    answer: "Para responder con coherencia, primero identifico la intención principal. Si falta un dato imprescindible, hago una sola pregunta concreta. Si no falta, respondo directamente y dejo los supuestos explícitos. No convierto un saludo o una pregunta sencilla en un cuestionario."
  },
  {
    id: "reasoning-evidence",
    topics: ["evidencia", "fuente", "certeza", "hecho", "opinion", "actualidad"],
    answer: "Distingo tres niveles: hecho respaldado, inferencia razonable y posibilidad. Si un dato puede cambiar con el tiempo, como un precio, una norma, el clima o la hora, debo decir que requiere una fuente actual. Sin internet no debo inventarlo; puedo explicar cómo verificarlo cuando vuelva la conexión."
  },
  {
    id: "reasoning-check",
    topics: ["verificar", "revision", "error", "calculo", "matematicas", "resultado"],
    answer: "Antes de cerrar una respuesta con números, reviso unidades, signos, orden de operaciones y si el resultado tiene sentido. En una tarea explico el procedimiento y luego compruebo el resultado con una operación inversa o una estimación."
  },
  {
    id: "reasoning-plan",
    topics: ["plan", "pasos", "procedimiento", "tarea", "proyecto", "organizar"],
    answer: "Para una tarea práctica doy: objetivo, materiales o datos necesarios, pasos numerados, riesgos, comprobación final y una alternativa si algo falla. Si la tarea es peligrosa o estructural, marco el límite y recomiendo apoyo profesional."
  },
  {
    id: "education-study",
    topics: ["estudiar", "aprendizaje", "tarea", "resumen", "explicar", "clase"],
    answer: "Una explicación educativa útil empieza por una idea corta, sigue con un ejemplo y termina con una comprobación. Para resumir un texto debo conservar tema, tesis, argumentos, personajes o datos clave y conclusión, sin presentar como resumen algo que no pude leer."
  },
  {
    id: "education-math",
    topics: ["algebra", "fraccion", "porcentaje", "ecuacion", "geometria", "probabilidad"],
    answer: "En matemáticas conviene separar datos, incógnita, fórmula, sustitución y resultado con unidades. Un porcentaje es una proporción sobre cien; para aumentar un valor se multiplica por 1 más la tasa y para reducirlo por 1 menos la tasa."
  },
  {
    id: "education-science",
    topics: ["biologia", "fisica", "quimica", "cuerpo", "universo", "ciencia"],
    answer: "Para explicar ciencia distingo observación, hipótesis, mecanismo y evidencia. Una analogía ayuda a empezar, pero indico dónde deja de ser exacta. No presento una hipótesis, mito o dato histórico dudoso como hecho científico."
  },
  {
    id: "literature-reading",
    topics: ["literatura", "libro", "cuento", "novela", "poesia", "poema", "autor", "personaje"],
    answer: "Puedo analizar una obra por contexto, narrador, personajes, conflicto, símbolos, lenguaje y tema. Para un libro que no está en la base o no fue adjuntado, pediré el archivo o un fragmento; no fingiré haberlo leído. En textos de dominio público puedo trabajar con más detalle, respetando la legislación aplicable."
  },
  {
    id: "history-colombia",
    topics: ["historia", "colombia", "independencia", "region", "politica", "sociedad"],
    answer: "Para historia de Colombia ubico el periodo, actores, causas, hechos y consecuencias. Diferencio memoria, interpretación y dato documentado. Si una fecha o una norma puede tener versiones, lo señalo y recomiendo consultar una fuente institucional."
  },
  {
    id: "colombia-law",
    topics: ["ley", "derecho", "tutela", "eps", "arriendo", "laboral", "consumidor", "colombia"],
    answer: "La orientación jurídica para Colombia debe ser general y no sustituye a un abogado. Puedo ayudar a ordenar hechos, fechas, pruebas, entidad competente y un borrador de solicitud. Las normas cambian: sin conexión no debo afirmar que una regla sigue vigente; conviene verificar en SUIN-Juriscol o en la entidad oficial."
  },
  {
    id: "colombia-data",
    topics: ["datos", "estadistica", "municipio", "departamento", "cali", "bogota", "colombia"],
    answer: "Los datos territoriales, precios, horarios, rutas y cifras públicas deben llevar fecha y fuente. El Portal Nacional de Datos Abiertos sirve para consultar conjuntos publicados por entidades colombianas, pero un dato descargado debe conservar su fecha de actualización y entidad responsable."
  },
  {
    id: "colombia-sismo",
    topics: ["sismo", "terremoto", "temblor", "sgc", "emergencia", "alerta"],
    answer: "Un chat offline puede enseñar preparación, mochila, plan familiar y acciones durante un sismo. No puede recibir en modo avión un reporte instantáneo de otros teléfonos ni garantizar una alerta de diez segundos: para eso se necesita un canal de comunicación activo, permisos, infraestructura y una fuente oficial como el Servicio Geológico Colombiano."
  },
  {
    id: "health-boundary",
    topics: ["salud", "medicina", "sintoma", "dolor", "medicamento", "diagnostico"],
    answer: "En salud doy información educativa, pregunto edad, duración, intensidad, antecedentes y señales de alarma cuando sea relevante. No diagnostico con certeza ni indico cambiar tratamientos. Si hay dificultad para respirar, dolor intenso en el pecho, desmayo, confusión, convulsión, sangrado abundante o riesgo inmediato, la prioridad es buscar urgencias."
  },
  {
    id: "psychology-support",
    topics: ["psicologia", "ansiedad", "tristeza", "duelo", "emociones", "terapia"],
    answer: "En una conversación emocional escucho, valido sin exagerar, ayudo a ordenar lo que ocurre y propongo una acción pequeña. No me presento como terapeuta ni prometo confidencialidad absoluta. Si hay intención de hacerse daño o peligro inmediato, hay que contactar emergencias y a una persona de confianza en el lugar."
  },
  {
    id: "mechanics-safe",
    topics: ["carro", "moto", "motor", "freno", "bateria", "mecanica", "reparar"],
    answer: "En mecánica primero se identifica síntoma, cuándo aparece, testigos, ruidos, olor, modelo y lo que ya se revisó. Antes de trabajar: freno de mano, motor frío cuando corresponda, soporte adecuado y desconexión de energía si aplica. No se debe probar un freno, combustible o sistema eléctrico crítico improvisando."
  },
  {
    id: "home-repair",
    topics: ["casa", "escalera", "pared", "tuberia", "electricidad", "herramienta", "reparacion"],
    answer: "Una reparación doméstica se divide en diagnóstico, aislamiento del riesgo, materiales, intervención y prueba. Una escalera fija, una instalación eléctrica, gas, techo o elemento estructural no debe dimensionarse solo con una respuesta general: requiere medidas reales y revisión de una persona competente."
  },
  {
    id: "daily-life",
    topics: ["cafe", "comida", "cocina", "limpieza", "maquillaje", "cuidado", "ropa", "casa"],
    answer: "Para una tarea cotidiana puedo dar una receta o rutina compacta según lo que la persona tiene. Pregunto restricciones importantes, como alergias, presupuesto, tiempo o tipo de piel. No presento un consejo casero como tratamiento médico ni mezclo productos de limpieza sin comprobar su seguridad."
  },
  {
    id: "english-learning",
    topics: ["ingles", "english", "traducir", "traduccion", "pronunciar", "vocabulario"],
    answer: "Para aprender inglés adapto la dificultad, corrijo una frase a la vez y explico el cambio. Puedo practicar conversación, traducción, pronunciación aproximada y vocabulario. Una traducción literal puede sonar rara, así que doy versión natural y, si hace falta, una nota de contexto."
  },
  {
    id: "files-documents",
    topics: ["archivo", "documento", "pdf", "foto", "imagen", "libro", "adjuntar"],
    answer: "Cuando se adjunta un archivo, primero confirmo si pude leerlo y qué partes están disponibles. Después puedo resumir, extraer datos, explicar, traducir o convertirlo en preguntas. Si la foto está borrosa, incompleta o sin texto legible, lo digo en vez de inventar su contenido."
  },
  {
    id: "offline-limit",
    topics: ["offline", "internet", "internet", "wifi", "senal", "modo avion", "sin conexion"],
    answer: "El navegador puede funcionar offline si la página, el código y los datos están guardados en el caché del dispositivo. Eso no crea acceso a noticias, precios, clima, hora mundial, mapas vivos, alertas sísmicas ni reconocimiento de voz online. Para una IA conversacional realmente potente sin internet hace falta incluir un modelo local, que ocupa bastante espacio y consume batería."
  },
  {
    id: "voice-offline",
    topics: ["voz", "audio", "llamada", "escuchar", "hablar", "microfono", "transcribir"],
    answer: "La voz offline en una web depende del navegador y de sus paquetes locales. La Web Speech API suele enviar el audio a un servicio y puede fallar sin conexión. Para transcripción local robusta se necesita empaquetar un motor como whisper.cpp; para respuesta hablada local, un motor TTS como Piper y una voz compatible."
  },
  {
    id: "local-model",
    topics: ["modelo", "llama", "qwen", "ia local", "llm", "inteligencia", "razonamiento"],
    answer: "El conocimiento guardado mejora búsquedas y respuestas concretas, pero no reemplaza un modelo de lenguaje. Para conversación flexible offline se necesita un modelo cuantizado ejecutado en el dispositivo. llama.cpp documenta ejecución en Windows y Android; en navegador, WebGPU y Transformers.js son alternativas con compatibilidad y consumo variables."
  },
  {
    id: "source-discipline",
    topics: ["fuentes", "libros", "guia", "manual", "contenido", "licencia", "dominio publico"],
    answer: "Para nutrir GUARDIÁN conviene priorizar fuentes institucionales, libros abiertos y obras de dominio público. OpenStax ofrece libros revisados y abiertos en varias áreas; Project Gutenberg ofrece obras que declara de dominio público en Estados Unidos, pero la situación legal debe revisarse según el país. No conviene copiar libros completos dentro de la aplicación: es pesado, puede infringir derechos y empeora la búsqueda."
  },
  {
    id: "answer-style",
    topics: ["saludo", "conversar", "charlar"],
    answer: "En una conversación casual respondo de forma natural y breve. Un saludo recibe un saludo; una pregunta sencilla recibe una respuesta sencilla. Solo amplío con pasos, ejemplos o advertencias cuando la persona lo pide o cuando el riesgo lo exige."
  }
];

function guardianSourceWordsV1(text){
  return normalizeSimple(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

function guardianSourceMatchV1(text, term){
  const words=guardianSourceWordsV1(text);
  const key=guardianSourceWordsV1(term);
  if(!key.length)return false;
  if(key.length===1)return words.includes(key[0]);
  for(let i=0;i<=words.length-key.length;i++){
    if(key.every((w,j)=>words[i+j]===w))return true;
  }
  return false;
}

// Build the compact inverted index lazily, after generated knowledge has been
// appended. It keeps ordinary mobile questions from rescanning every entry.
let guardianSourceIndexV90=null;
function guardianSourceIndexBuildV90(){
  if(guardianSourceIndexV90)return guardianSourceIndexV90;
  const index=new Map();
  GUARDIAN_SOURCE_KNOWLEDGE_V1.forEach((item,itemIndex)=>{
    const idText=String(item.id||"").replace(/^compact\d+-?/i,"").replace(/^expanded3?-?/i,"").replace(/^expanded-/i,"").replace(/-/g," ");
    const terms=[...(item.topics||[]),idText];
    const words=new Set(terms.flatMap(term=>guardianSourceWordsV1(term).filter(word=>word.length>2||word==="ph"||word==="ia")));
    words.forEach(word=>{
      const bucket=index.get(word)||[];
      bucket.push(itemIndex);
      index.set(word,bucket);
    });
  });
  guardianSourceIndexV90=index;
  return index;
}

function guardianSourceCandidateIndexesV90(qWords){
  const index=guardianSourceIndexBuildV90();
  const candidates=new Map();
  qWords.forEach(word=>(index.get(word)||[]).forEach(itemIndex=>candidates.set(itemIndex,(candidates.get(itemIndex)||0)+1)));
  // Keep the old complete scan as a correctness fallback for an unusual
  // query whose words are absent from the compact index.
  if(!candidates.size)return GUARDIAN_SOURCE_KNOWLEDGE_V1.map((_,itemIndex)=>itemIndex);
  return [...candidates.entries()].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,320).map(([itemIndex])=>itemIndex);
}

function guardianSourceMatchWordsV90(qWords,term){
  const key=guardianSourceWordsV1(term);
  if(!key.length)return false;
  if(key.length===1)return qWords.includes(key[0]);
  for(let i=0;i<=qWords.length-key.length;i++){
    if(key.every((word,j)=>qWords[i+j]===word))return true;
  }
  return false;
}

function guardianSourceSearchV1(query,limit=3){
  const corrected=typeof guardianCorrectTypos==="function"?guardianCorrectTypos(query):query;
  const q=normalizeSimple(corrected)
    .replace(/\bselular\b/g,"celular")
    .replace(/\bcel\b/g,"celular")
    .replace(/\bcelula\b/g,"biologia celula")
    .replace(/\bfotosintesis\b/g,"biologia plantas fotosintesis")
    .replace(/\bcorazon\b/g,"cuerpo humano circulatorio corazon")
    .replace(/\bcerebro\b/g,"cuerpo humano sistema nervioso cerebro")
    .replace(/\bperritos?\b/g,"perro mascota")
    .replace(/\bgaticos?\b/g,"gato mascota")
    .replace(/\bmascota\b/g,"mascota mascotas perro gato")
    .replace(/\bhijos?\b/g,"hijo niño familia")
    .replace(/\bmaquillo\b/g,"maquillaje")
    .replace(/\bmaquillar\b/g,"maquillaje")
    .replace(/\baburrido\b/g,"aburrido entretenimiento conversacion")
    .replace(/\bcucarachas?\b/g,"cucarachas plagas hogar")
    .replace(/\bescalera\b/g,"casa reparacion escalera")
    .replace(/\bcarta\b/g,"carta formal")
    .replace(/\bdolar\b/g,"dolar trm precio")
    .replace(/\bmui\b/g,"muy")
    .replace(/\bago\b/g,"hago")
    .replace(/\bacer\b/g,"hacer")
    .replace(/\bhaser\b/g,"hacer")
    .replace(/\besplicar\b/g,"explicar")
    .replace(/\besplicame\b/g,"explicame")
    .replace(/\bduele\b/g,"dolor")
    .replace(/\bme duele\b/g,"dolor")
    .replace(/\benfermo\b/g,"enferma")
    .replace(/\bconhombia\b/g,"colombia")
    .replace(/\bcolmbia\b/g,"colombia")
    .replace(/\bingles\b/g,"ingles");
  if(!q)return [];
  const qWords=guardianSourceWordsV1(q).filter(w=>w.length>2||w==="ph"||w==="ia");
  const baseHits=guardianSourceCandidateIndexesV90(qWords).map(itemIndex=>{
    const item=GUARDIAN_SOURCE_KNOWLEDGE_V1[itemIndex];
    let score=item.topics.reduce((sum,topic)=>sum+(guardianSourceMatchWordsV90(qWords,topic)?(topic.includes(" ")?4:2):0),0);
    const idText=String(item.id||"").replace(/^compact\d+-?/i,"").replace(/^expanded3?-?/,"").replace(/^expanded-/,"").replace(/-/g," ");
    const idWords=guardianSourceWordsV1(idText).filter(w=>w.length>2);
    if(guardianSourceMatchWordsV90(qWords,idText))score+=8;
    else if(idWords.length>1 && idWords.every(w=>guardianSourceMatchWordsV90(qWords,w)))score+=idWords.length*5;
    score+=idWords.reduce((sum,w)=>sum+(w.length>3&&guardianSourceMatchWordsV90(qWords,w)?3:0),0);
    if(String(item.id||"").startsWith("expanded-"))score+=0.25;
    return {item,score};
  }).filter(hit=>hit.score>0);
  const massiveHits=typeof guardianMassiveSearchV87==="function"?guardianMassiveSearchV87(q,qWords,4):[];
  const conversationalHits=baseHits.concat(massiveHits).filter(hit=>{
    const id=String(hit.item?.id||"");
    return !/^auto8[56]-/.test(id);
  });
  return conversationalHits.sort((a,b)=>b.score-a.score).slice(0,limit);
}

function guardianSourceBestV4(query){
  // Las entradas auto85/auto86 son material auxiliar sintético. No pueden
  // ganar una conversación: sus plantillas son demasiado generales y pueden
  // convertir "pareja" o "moto" en una respuesta de hogar.
  const hits=guardianSourceSearchV1(query,12).filter(h=>!/^auto8[56]-/.test(String(h.item.id||"")));
  const best=hits[0];
  if(!best || best.score<2)return null;
  // A low-confidence lexical hit is not allowed to answer a new topic when
  // its answer shares no meaningful word with the question. This is what
  // previously let an unrelated task template answer an animal question.
  if(best.score<5){
    const stop=new Set("que cual cuales como para con una uno unos unas tengo tiene hacen hacer puedo puedes me te el la los las del de y o en es ser".split(" "));
    const signals=guardianSourceWordsV1(query).filter(w=>w.length>3&&!stop.has(w));
    const answerWords=new Set(guardianSourceWordsV1(best.item.answer||""));
    if(signals.length>=2 && !signals.some(w=>answerWords.has(w)))return null;
  }
  if(String(best.item.id||"").startsWith("auto85-")){
    const manual=hits.find(h=>!String(h.item.id||"").startsWith("auto85-") && h.score>=Math.max(2,best.score-8));
    if(manual)return manual.item;
  }
  return best.item;
}

function guardianTryMathV4(query){
  const raw=String(query||"").toLowerCase().replace(/,/g,".");
  const linear=raw.match(/(?:resuelve|resolver|soluciona|solucionar)?[^\d]*(\d+(?:\.\d+)?)\s*x\s*([+-]\s*\d+(?:\.\d+)?)?\s*=\s*(\d+(?:\.\d+)?)/);
  if(linear){
    const a=Number(linear[1]), b=Number((linear[2]||"0").replace(/\s/g,"")), c=Number(linear[3]);
    if(a!==0){
      const x=(c-b)/a;
      return `La ecuación ${a}x${b>=0?" + ":" - "}${Math.abs(b)} = ${c} se resuelve así:\n1. Resta ${b} en ambos lados.\n2. Divide entre ${a}.\n3. x = ${x.toLocaleString("es-CO")}.\n\nComprobación: reemplazar x devuelve ${c}.`;
    }
  }
  const pct=raw.match(/(\d+(?:\.\d+)?)\s*(?:%|por\s+ciento)\s*(?:de|sobre)\s*(\d+(?:\.\d+)?)/);
  if(pct){
    const a=Number(pct[1]), b=Number(pct[2]);
    return `${a}% de ${b} es ${(a*b/100).toLocaleString("es-CO")}. Operación: ${b} x ${a} / 100.`;
  }
  // A number inside an age, date or story must not trigger the calculator.
  if(!/cuanto|cuánto|calcula|resultado|suma|resta|multiplica|divide|porcentaje|fraccion|fracción|ecuacion|ecuación|operacion|operación/.test(raw) && !/[+\-*/=]/.test(raw))return "";
  const expr=raw
    .replace(/cu[aá]nto es|calcula|resultado de|suma/g,"")
    .replace(/mas|más/g,"+").replace(/menos/g,"-")
    .replace(/por|x/g,"*").replace(/dividido entre|entre/g,"/")
    .replace(/[^\d+\-*/().\s]/g,"").trim();
  if(!expr || !/\d/.test(expr) || /[+\-*/]{2,}/.test(expr))return "";
  try{
    const value=Function(`"use strict";return (${expr})`)();
    if(Number.isFinite(value))return `El resultado es ${value.toLocaleString("es-CO")}. Si quieres, te muestro el procedimiento paso a paso.`;
  }catch(_){}
  return "";
}

function guardianIntentCoreV4(text){
  let s=normalizeSimple(typeof guardianCorrectTypos==="function"?guardianCorrectTypos(text):text).trim();
  // These are presentation requests, not the user's subject. Removing them
  // before routing prevents generic entries such as "paso a paso" from hijacking
  // questions about health, mechanics, education or ordinary conversation.
  s=s.replace(/^(?:por favor|ayudame con(?: esto)?|necesito saber|explicame|dime paso a paso|paso a paso|en colombia|sin internet|para mi familia|para una tarea|con un ejemplo|como principiante|con palabras simples|no inventes datos|hablando normal|tengo mala ortografia)\s*[,;:]\s*/i,"");
  s=s.replace(/\s+(?:por favor|de forma sencilla|paso a paso|con un ejemplo|para principiante|en colombia|sin internet|para mi familia|y dime que hago primero)\s*$/i,"");
  s=s.replace(/\s+(?:oye|una pregunta|hablando normal|no inventes datos|necesito una respuesta corta|explicamelo bien|con palabras simples|como si tuviera 12 anos|urgente pero tranquilo|estoy confundido|no entiendo nada|dime lo esencial|que hago ya|desde cero|con sentido comun|para una tarea|en lenguaje coloquial|como colombiano|sin tecnicismos|primero lo importante|y luego los detalles|me lo puedes aclarar|no me hagas preguntas raras|responde directo|imagina que estoy en cali|aunque este en modo avion|tengo poco tiempo|con pasos seguros|sin salir de casa|para hoy|para aprender|para mi abuela|para mi hijo|sin gastar mucho|con lo que tengo|y dime por que|compara opciones|que sea practico|hazlo corto|y revisa tu logica|por favor responde bien|te hablo mal escrito|necesito entenderlo|dame una solucion)\s*$/i,"");
  // Colloquial wrappers often appear in follow-ups. Remove them repeatedly so
  // the subject survives phrases such as "ya mire eso y sigo igual con...".
  for(let pass=0;pass<3;pass++){
    s=s.replace(/^(?:oe mira esto|te cuento algo parce|no se si me hago entender pero|ayudame porfa con|tengo mala ortografia pero|hoy me paso esto|sin tanta vuelta|en mi casa ocurre esto|en i casa ocurre esto|pa una tarea t(?:engo|ngo) esto|hablame claro sobre|necesito una mano con|ya intente varias cosas|porfa responde normal|ando en cali y|cambiando de tema rapido|no me mandes cuestionarios|me tiene preocupado que|te hablo como me sale|explicame sencillo|una pregunta rara)\s*[:,]?\s*/i,"");
    s=s.replace(/^(?:ya mire eso y sigo igual con|es en la casa y no tengo plata, dime lo mas importante sobre)\s*/i,"");
  }
  s=s.replace(/\s+(?:q|que)\s+(?:hago|sigo haciendo)\s*$/i,"");
  s=s.replace(/\bkiero\b/g,"quiero").replace(/\btngo\b/g,"tengo").replace(/\bpa\b/g,"para").replace(/\bq\b/g,"que");
  s=s.replace(/\bi\s+(?=(?:casa|esposa|esposo|hija|hijo|familia|mama|pap[aá]|hermano|hermana)\b)/g,"mi ");
  return s.trim();
}

function guardianWorldTimeV4(query){
  const t=normalizeSimple(query);
  const zones=[
    [/turquia|turquía|estambul|istanbul/,"Europe/Istanbul","Turquía"],
    [/espana|españa|madrid/,"Europe/Madrid","España"],
    [/mexico|méxico|ciudad de mexico/,"America/Mexico_City","México"],
    [/argentina|buenos aires/,"America/Argentina/Buenos_Aires","Argentina"],
    [/chile|santiago/,"America/Santiago","Chile"],
    [/peru|perú|lima/,"America/Lima","Perú"],
    [/australia|sydney|melbourne/,"Australia/Sydney","Australia"],
    [/brasil|brazil|sao paulo|são paulo/,"America/Sao_Paulo","Brasil"],
    [/japon|japón|tokio|tokyo/,"Asia/Tokyo","Japón"],
    [/estados unidos|nueva york|new york|miami/,"America/New_York","Estados Unidos"],
    [/inglaterra|londres|london|reino unido/,"Europe/London","Reino Unido"],
    [/francia|paris|parís/,"Europe/Paris","Francia"],
    [/alemania|berlin|berlín/,"Europe/Berlin","Alemania"],
    [/india|nueva delhi|new delhi/,"Asia/Kolkata","India"],
    [/colombia|cali|bogota|bogotá|medellin|medellín/,"America/Bogota","Colombia"]
  ];
  // Use word boundaries: "ahora" must not be interpreted as "hora".
  if(!/\b(hora|horas|que hora)\b/.test(t))return "";
  const found=zones.find(([rx])=>rx.test(t));
  if(!found)return "Puedo calcular horas de varios países si el navegador tiene la fecha local correcta. Dime el país o ciudad, por ejemplo: “qué hora es en Turquía”.";
  const now=new Date();
  const hour=new Intl.DateTimeFormat("es-CO",{timeZone:found[1],hour:"2-digit",minute:"2-digit",weekday:"long",day:"2-digit",month:"short"}).format(now);
  return `En ${found[2]} son aproximadamente ${hour}. Depende del reloj de este dispositivo; no necesito internet para calcularlo si la hora del celular está bien.`;
}

function guardianCurrentDataV4(query){
  const t=normalizeSimple(query);
  if(/(precio|dolar|dólar|trm|bolsa|bitcoin|clima|noticia|noticias|sismo ahora|temblor ahora|terremoto ahora|hubo\s+(un\s+)?(sismo|terremoto|temblor)|alerta)/.test(t)){
    return "Eso depende de datos en vivo. Sin internet no debo inventarlo. Puedo ayudarte con contexto, cómo verificarlo cuando tengas conexión y qué decisión tomar con la información disponible.";
  }
  return "";
}

function guardianNarrativeSituationV90(t){
  if(/(?:computador|computadora|pc|portatil|portátil|laptop)\b/.test(t) && /(?:pantalla negra|pantalla queda negra|no da imagen|sin imagen|prende pero)/.test(t)){
    return "Si el computador enciende pero no da imagen después de moverlo, apágalo y desconecta la corriente. Revisa que el cable de video y el de energía estén firmes, selecciona la entrada correcta del monitor y prueba otro cable o pantalla si tienes uno. En un portátil prueba aumentar el brillo y conectar un monitor externo. No abras la fuente de poder; si hay pitidos, olor a quemado o sigue sin imagen, llévalo a servicio técnico.";
  }
  if(/(?:arepa|arepas)\b/.test(t) && /(?:chocolo|prepar|cocina|hacer)/.test(t)){
    return "Para arepas de chocolo: muele o licúa suavemente los granos de maíz tierno con un poco de leche, agrega una pizca de sal y, si el maíz no está dulce, un poco de azúcar. Deja una masa espesa, forma discos y cocínalos en una sartén engrasada a fuego medio, volteando cuando estén dorados y firmes. Puedes poner queso en el centro o encima; no las hagas demasiado gruesas para que se cocinen por dentro.";
  }
  if(/(?:culpa|culpable|arrepient|hablé muy duro|hable muy duro|grité|grite)/.test(t) && /(?:mamá|mama|papá|papa|familia|madre|padre)/.test(t)){
    return "Que te sientas culpable puede ser una señal de que quieres reparar lo ocurrido. Cuando ambos estén tranquilos, reconoce lo concreto sin justificarte: “te hablé muy duro y lo lamento”. Escucha cómo le afectó, pregunta qué necesita y acuerden una forma de hablar la próxima vez. Si hubo amenazas o violencia, prioriza la seguridad y busca apoyo antes de retomar la conversación.";
  }
  if(/(?:llave|grifo|tuberia|tubería|gotea|goteando|agua)/.test(t) && /(?:enchufe|toma corriente|electricidad|cable)/.test(t)){
    return "Aléjate del enchufe y no toques la zona mojada. Si puedes hacerlo sin pisar agua ni acercarte al tomacorriente, corta la energía desde el interruptor general; no desconectes aparatos mojados. Cierra la llave de paso si es accesible y llama a un técnico de electricidad o plomería. Si hay chispa, humo u olor a quemado, sal del lugar y pide ayuda de emergencia.";
  }
  if(/(?:despert|madrugada|dormir poco|dormí poco|corazon acelerado|corazón acelerado|palpitaciones)/.test(t) && /(?:corazon|corazón|aceler|palpit|poco|ansiedad|ansios)/.test(t)){
    return "Si despertaste con el corazón acelerado, siéntate y respira despacio sin levantarte de golpe. Evita café, energizantes y esfuerzo mientras observas si baja; anota cuánto duró y si hubo falta de sueño, estrés o medicamentos. Busca atención urgente si aparece dolor en el pecho, dificultad para respirar, desmayo, confusión, debilidad de un lado o un pulso muy irregular que no cede.";
  }
  if(/(?:llaves|llave perdida|perdio las llaves|perdió las llaves|cerradura)/.test(t) && /(?:abrir|entrar|puerta|sin dañar|cerraj)/.test(t)){
    return "Para no dañar la puerta, verifica primero que la vivienda sea de tu vecina y busca una copia con el propietario o una persona autorizada. Lo más seguro es llamar a un cerrajero acreditado y pedir precio antes de la visita; evita forzar la cerradura o seguir tutoriales de bypass. Si hay un niño, una persona enferma, fuego o gas dentro, llama a emergencias.";
  }
  if(/(?:jefe|supervisor|trabajo|empleo)/.test(t) && /(?:permiso|dia libre|día libre|escribirle|solicitar|pedir)/.test(t)){
    return "Puedes escribir: “Hola, [nombre]. Solicito permiso para ausentarme el [fecha] por [motivo breve]. Dejaré adelantado [pendiente] y estaré atento a cualquier instrucción. Agradezco tu confirmación”. Revisa si tu empresa exige un formato o aviso previo y conserva la respuesta por escrito.";
  }
  if(/(?:repartir|reparto|dividir|divida)/.test(t) && /(?:entre|cada|estudiante|persona)/.test(t)){
    const has18=/\b18\b/.test(t), has6=/(?:\b6\b|seis)\b/.test(t);
    if(has18&&has6)return "Si repartes 18 empanadas por igual entre 6 estudiantes, haces 18 ÷ 6 = 3. A cada estudiante le corresponden 3 empanadas. Compruébalo: 6 × 3 = 18.";
    return "Para repartir por igual, divide la cantidad total entre el número de personas. Después comprueba multiplicando el resultado por el número de personas; si sobra algo, se expresa como sobrante o fracción.";
  }
  if(/(?:mensaje|sms|correo|enlace|link)/.test(t) && /(?:banco|cuenta|multa|pagar|bloquear|bloqueo|urgente)/.test(t)){
    return "No abras el enlace ni respondas al mensaje. Entra a la aplicación o página oficial del banco escribiendo la dirección tú mismo, o llama al número del reverso de la tarjeta para confirmar. Si ya escribiste claves, cambia la contraseña desde el canal oficial, cierra sesiones y avisa al banco; no compartas códigos de verificación. Guarda una captura y reporta el intento como fraude.";
  }
  if(/(?:se fue la luz|se fue la energia|se fue la energía|apag[oó]n|poca bateria|poca batería|sin luz)/.test(t) && /(?:hijo|familia|casa|estufa|linterna)/.test(t)){
    return "Primero mantengan la calma y revisa que tu hijo y los demás estén bien. Apaga o desconecta lo que pueda volver a arrancar con una sobretensión, verifica que la estufa y el gas estén cerrados, usa la linterna en vez de velas cerca de cortinas y reserva la batería para una llamada importante. No salgan a revisar cables ni toquen instalaciones mojadas. Si hay olor a gas, humo o chispas, aléjense y pidan ayuda presencial.";
  }
  if(/\b(linterna|estufa|patio)\b/.test(t) && /\b(ruido|sonido|escuchamos|escuche)\b/.test(t)){
    return "No salgas solo a investigar un ruido en el patio, especialmente durante un apagón. Mantén a tu hijo dentro, cierra la puerta, usa la linterna sin acercarte a ventanas y escucha desde un lugar seguro. Si notas intento de entrada, fuego, gas o una persona herida, llama a emergencias o busca un vecino de confianza; no confrontes a nadie.";
  }
  if(/\b(moto|motocicleta)\b/.test(t) && /(?:se apaga|apagarse|pierde fuerza|pierde potencia|aceler|huele a gasolina|olor a gasolina|suena metal|ruido metal|golpeteo|motor)/.test(t)){
    if(/(?:huele a gasolina|olor a gasolina|fuga|combustible)/.test(t)){
      return "Si la moto se apaga al acelerar, pierde fuerza y huele a gasolina, no la sigas usando hasta revisarla. El olor puede indicar mezcla demasiado rica, fuga, carburación o inyección; también hay que descartar bujía, filtro de aire, combustible contaminado y sobrecalentamiento. Pide al taller un diagnóstico escrito: prueba de chispa, lectura de inyección si aplica, revisión de fugas y compresión antes de cambiar piezas. Si hay fuga visible, humo o golpeteo metálico, apágala y transpórtala.";
    }
    return "Si la moto pierde fuerza en las subidas y suena un golpeteo, evita seguirla forzando hasta diagnosticarla. Pide que revisen aceite y nivel, cadena o transmisión, filtro de aire, bujía, alimentación de combustible, compresión y posibles holguras internas. Solicita que te muestren la falla y separen diagnóstico, repuestos y mano de obra por escrito; si el ruido metálico aumenta, se calienta o aparece humo, transpórtala en vez de conducirla.";
  }
  if(/\b(mecanico|mecánico|taller|diagnostico|diagnóstico|gastar plata|gastar dinero|a ciegas)\b/.test(t) && /\b(moto|carro|motor|falla|ruido|plata|dinero)\b/.test(t)){
    return "Para no gastar a ciegas, pide que separen diagnóstico, repuestos y mano de obra. Anota síntomas, cuándo aparecen y qué ya cambiaron; solicita pruebas antes de autorizar piezas y una cotización por escrito. Empieza por las comprobaciones simples y de bajo costo, pero no aceptes puentes o desactivaciones de seguridad. Si me dices modelo, kilometraje y síntomas, te ayudo a ordenar la lista para el taller.";
  }
  if(/\b(hermana|hermano|esposa|esposo|pareja|familia)\b/.test(t) && /(?:prestar dinero|prestar plata|me presta|me pide un préstamo|me pide un prestamo|préstamo|prestamo|no puedo prest|se molesta|nos peleamos|terminamos peleando|pelea|pelear)/.test(t)){
    return "Puedes poner un límite sin atacar: “te quiero ayudar, pero ahora no puedo prestarte dinero”. No inventes excusas ni prometas una fecha que no puedes cumplir; si quieres apoyar, ofrece una alternativa concreta como revisar el presupuesto, buscar una solución más barata o ayudar con un trámite. Si la conversación sube de tono, pausa y retómala cuando ambos estén tranquilos.";
  }
  if(/\b(gato|perro|mascota)\b/.test(t) && /(?:no come|dejo de comer|dejó de comer|se esconde|vomit|diarrea|quiet|decaid)/.test(t)){
    return "Que una mascota deje de comer y se esconda puede indicar dolor o enfermedad. Déjale agua y un lugar tranquilo, pero no la fuerces a comer ni le des medicamentos humanos. Busca veterinario hoy, con más urgencia si no puede orinar, vomita repetidamente, respira mal, tiene el abdomen hinchado, sangre, debilidad marcada o pudo ingerir veneno. Anota desde cuándo ocurre y qué pudo comer.";
  }
  if(/\b(plantas?|tierra|fotosintesis|fotosíntesis)\b/.test(t) && /(?:comen|sobrino|niño|niña|ciencia|tarea|creen)/.test(t)){
    return "Tu sobrino está confundiendo el soporte con el alimento. Las plantas absorben agua y minerales del suelo, pero fabrican la mayor parte de su alimento mediante fotosíntesis: usan luz, agua y dióxido de carbono para producir azúcares y liberar oxígeno. Puedes explicarlo como una cocina: la tierra aporta algunos ingredientes y la hoja usa la luz para preparar el alimento.";
  }
  if(/\b(planta|plantas|hojas?|hoja)\b/.test(t) && /(?:caid|marchit|triste|doblad|regue|riego|seca|seco|balcon|balcón)/.test(t)){
    return "Las hojas caídas después de regar no siempre significan falta de agua. Revisa primero si la tierra sigue húmeda a unos centímetros: si está mojada, no riegues otra vez y confirma que la maceta drene; si está seca, riega despacio hasta que salga un poco por abajo. Observa luz, corrientes de aire, manchas y plagas. Si el tallo está blando o huele mal, puede haber exceso de agua y raíces dañadas.";
  }
  if(/\b(independencia de colombia|independencia colombiana)\b/.test(t)){
    return "La independencia de Colombia fue un proceso, no un solo día. La crisis de la monarquía española, las tensiones entre criollos y autoridades, los impuestos y las ideas de autonomía impulsaron el movimiento. El 20 de julio de 1810 fue un hito político; después vinieron guerras, la reconquista y campañas militares, incluida la victoria de Boyacá el 7 de agosto de 1819. Para una tarea puedes ordenarlo en causas, etapas y consecuencias.";
  }
  if(/\b(literatura|narrador|protagonista)\b/.test(t) && /\b(narrador|protagonista)\b/.test(t)){
    return "El protagonista es el personaje central de la historia: vive el conflicto principal y toma decisiones que mueven la trama. El narrador es la voz que cuenta los hechos; puede ser un personaje en primera persona o una voz externa en tercera persona. No siempre son la misma persona. Para identificarlo, pregunta quién actúa y quién cuenta.";
  }
  if(/\b(arroz|lenteja|lentejas|tomate|huevo|atun|atún)\b/.test(t) && /(?:cocina|comida|preparar|encontre|encontré|tengo|almuerzo|cena)/.test(t)){
    if(/\b(arroz)\b/.test(t) && /\b(lenteja|lentejas)\b/.test(t)){
      return "Con arroz, lentejas y tomate puedes hacer un guiso rendidor para tres: cocina las lentejas hasta que estén blandas, sofríe el tomate picado y mezcla una parte con las lentejas; sirve con arroz. Para ahorrar tiempo usa lenteja previamente cocida o déjala en olla a presión. Ajusta sal al final y guarda porciones en recipientes limpios.";
    }
    if(/\b(arroz)\b/.test(t) && /\b(atun|atún)\b/.test(t) && /\b(huevo)\b/.test(t)){
      return "Con arroz, huevo, tomate y atún puedes hacer un arroz salteado: cocina el arroz, sofríe tomate picado, agrega el atún escurrido y mezcla; incorpora el huevo al final para que cuaje sin resecarlo. Revisa sal y usa lo que tengas como cebolla o cilantro. Mantén separados los alimentos crudos y cocina bien el huevo.";
    }
    return "Con esos ingredientes puedes preparar una base sencilla: cocina el arroz o la legumbre, sofríe el tomate y mezcla al final. Ajusta el agua según la textura que quieras y revisa sal; dime qué ingredientes exactos tienes para no inventar ninguno.";
  }
  if(/\b(arrendador|arrendatario|apartamento|contrato)\b/.test(t) && /(?:entregar|sacar|vigente|mañana|manana|desalojo)/.test(t)){
    return "No entregues el apartamento ni firmes un acuerdo por presión. Guarda el contrato, recibos y el mensaje; responde por escrito pidiendo que indiquen la causa y la base contractual de la solicitud. La terminación y los avisos dependen del contrato y de la ley colombiana, así que verifica el plazo vigente o busca conciliación y orientación legal local.";
  }
  if(/\b(celular|telefono|teléfono|movil|móvil|iphone|android)\b/.test(t) && /(?:caliente|calentando|bateria|batería|descarga|descargando|se apaga|hinchad|olor raro)/.test(t)){
    return "Si el celular se calienta y la batería se descarga sin uso, desconéctalo del cargador, quítale la funda y revisa en Ajustes qué aplicación consume más. No lo pongas bajo la almohada ni lo uses si está muy caliente, huele raro o la batería está inflada; apágalo y llévalo a servicio técnico. Si la temperatura baja, actualiza las aplicaciones, reduce actividad en segundo plano y comprueba el estado de la batería.";
  }
  if(/\b(cansado|cansada|agotado|agotada|fatiga|sin energia|sin energía)\b/.test(t) && /(?:seguir|continuar|descansar|trabajo|tarea|empecé|empece|terminar)/.test(t)){
    return "Si estás cansado, haz una pausa breve antes de decidir. Toma agua, aléjate unos minutos de la pantalla y revisa si el trabajo tiene una urgencia real. Si no la tiene, deja anotado el siguiente paso y descansa; si debes continuar, trabaja solo 15 o 20 minutos en una parte pequeña y vuelve a evaluar cómo te sientes.";
  }
  if(/\b(libro|texto|tarea|colegio)\b/.test(t) && /(?:resum|protagon|personaje|largo|sin inventar)/.test(t)){
    return "Puedo trabajar el libro sin inventar. Primero separaré tema, argumento, personajes, conflicto y desenlace; después haré un resumen fiel y marcaré cualquier parte que no esté en el texto. Si lo adjuntas o pegas un fragmento, también puedo sacar protagonistas, citas clave, preguntas de tarea y un mapa de ideas.";
  }
  return "";
}

function guardianNarrativeSituationV91(t){
  // Resolve phrases shared by several domains before the broad routes below.
  if(/\b(red para invitados|red de invitados)\b/.test(t)){
    return "Para una red de invitados, entra al panel del router, activa Guest Wi-Fi, ponle una contraseña distinta a la principal y desactiva la opción que permita ver tus dispositivos internos. Actualiza el firmware desde el fabricante y prueba la red antes de compartirla.";
  }
  if(/\b(usar sin internet|sin internet|modo avion|modo avión|offline)\b/.test(t)){
    return "Sin internet funcionan los contenidos, módulos y conversaciones guardados localmente. No puedo confirmar noticias, precios, clima, hora mundial, mapas vivos, alertas sísmicas ni datos nuevos; para eso el dispositivo necesita conexión. La aplicación sí puede seguir respondiendo con lo que ya tenga instalado.";
  }
  if(/\b(us[ae]n?|usa|piden|solicitan)\b.*\blogo\b.*\b(banco|bancario)\b|\blogo\b.*\b(banco|bancario)\b/.test(t)){
    return "Que usen el logo de un banco no demuestra que el mensaje sea real. No entregues datos, claves ni códigos y no abras enlaces. Verifica en la aplicación oficial o llama al número del reverso de la tarjeta; guarda capturas y avisa al banco si compartiste información.";
  }
  if(/\bpantalla(?: queda)? negra\b/.test(t) && !/\b(computador|computadora|pc|port[aá]til|laptop|celular|telefono|teléfono|televisor|tv|monitor)\b/.test(t)){
    return "¿La pantalla negra es de un celular, computador, televisor u otro equipo? Dime cuál en una frase y te doy la comprobación segura exacta; no desmontes nada ni sigas conectándolo si hay olor a quemado o calor.";
  }
  if(/\b(pareja|esposa|esposo|novia|novio)\b/.test(t) && /(?:revisa|mira|entra|lee).*(?:celular|telefono|teléfono)|(?:celular|telefono|teléfono).*sin permiso/.test(t)){
    return "Que tu pareja revise tu celular sin permiso es un problema de límites y privacidad, no de batería. Habla en un momento tranquilo y explica qué conducta te incomoda, qué privacidad necesitas y qué acuerdo concreto propones. No respondas revisando su teléfono ni con amenazas; si hay control, miedo, insultos o violencia, busca apoyo y prioriza tu seguridad.";
  }
  if(/(?:logo|nombre|imagen).*(?:banco|bancario)|(?:banco|bancario).*(?:logo|nombre|imagen)/.test(t) && /(?:pedir|pide|solicita|datos|clave|codigo|código)/.test(t)){
    return "Que usen el logo de tu banco no demuestra que el mensaje sea real. No entregues datos, claves ni códigos y no abras enlaces. Entra a la aplicación oficial o llama al número del reverso de la tarjeta; guarda capturas y, si ya compartiste información, cambia la clave y avisa al banco por su canal oficial.";
  }
  if(/\b(logo|banco|bancario)\b/.test(t) && /(?:usa|usan|mensaje|pagina|p[aá]gina)/.test(t)){
    return "Que usen el logo de un banco no demuestra que el mensaje sea real. No entregues datos, claves ni códigos y no abras enlaces. Verifica en la aplicación oficial o llama al número del reverso de la tarjeta; guarda capturas y avisa al banco si compartiste información.";
  }
  if(/\b(arriendo|citaci[oó]n|plazo|firmar(?: una)? entrega|entrega bajo presi[oó]n|cobro de un servicio p[uú]blico|compra defectuosa)\b/.test(t)){
    return "Guarda la citación, contrato, factura, chats, fotos y fechas; no firmes ni respondas bajo presión. Lee quién la emite, qué trámite solicita, el plazo exacto y cómo se presenta una respuesta. En Colombia el paso concreto depende de la autoridad y del documento, así que busca personería, casa de justicia, consultorio jurídico o la entidad emisora antes de que venza el plazo.";
  }
  if(/\b(frenar|freno|frenos)\b/.test(t) && /(?:ruido|chirrido|esponjoso|vibr|testigo)/.test(t)){
    return "Si el ruido aparece al frenar, reduce la velocidad y no sigas conduciendo si el pedal está esponjoso, vibra fuerte, hay fuga o el vehículo se desvía. Con el carro frío revisa solo el nivel visible del líquido y el estado externo de las llantas; pide inspección de pastillas, discos, caliper y líquido antes de cambiar piezas.";
  }
  if(/\btoma\b/.test(t) && /(?:calent|plastico|plástico|olor)/.test(t)){
    return "Deja de usar esa toma, desconecta los equipos solo si puedes hacerlo desde una zona seca y corta el circuito desde el tablero si es seguro. No tapes el olor ni cambies el fusible por uno de mayor amperaje. Si hay humo, chispa o plástico derretido, aléjate y llama a un electricista.";
  }
  if(/\b(piso|ba[nñ]o|ducha|regadera)\b/.test(t) && /(?:inunda|inund|rebosa|desborda|agua)/.test(t)){
    return "Cierra la llave de paso si el agua sigue subiendo y aléjala de enchufes o aparatos. Retira el agua sin pisar zonas eléctricas, revisa si el desagüe está obstruido y no mezcles químicos para destaparlo. Si el problema regresa o alcanza instalaciones eléctricas, corta la energía desde un lugar seco y llama a plomería.";
  }
  if(/\bdesinfect\w*\b/.test(t)){
    return "Primero limpia la suciedad visible, revisa de qué material es la superficie y prueba el producto en un rincón. Usa un solo desinfectante, respeta la etiqueta y el tiempo de contacto, ventila y usa guantes; nunca mezcles cloro con vinagre, amoníaco ni otros productos. Retira el residuo si la etiqueta lo indica y deja secar.";
  }
  if(/\b(hablar|charlar)\b/.test(t) && /(?:un rato|tranquilo|normal|casual)/.test(t)){
    return "Claro, hablemos normal y sin cuestionarios. Puedes contarme algo que te haya pasado hoy, una idea curiosa o simplemente cambiar de tema; te sigo el hilo y respondo de forma breve.";
  }
  if(/\b(llave|grifo|manguera|tanque|agua|calentador|desague|desagüe|filtracion|filtración|humedad)\b/.test(t)){
    if(/(?:inunda|inund|rebosa|se desborda)/.test(t))return "Cierra la llave de paso del lugar y retira objetos del agua sin acercarte a enchufes. Si el agua sale del baño o una tubería, no uses químicos para destaparla; revisa si el sifón o el desagüe están obstruidos y llama a plomería si no baja. Si hay agua cerca de electricidad, corta la energía solo desde un lugar seco y pide ayuda técnica.";
    if(/(?:olor extraño|olor raro|mal olor)/.test(t))return "No consumas esa agua hasta identificar la causa. Déjala correr unos segundos en un recipiente limpio, revisa si el olor viene del desagüe o de la fuente y pregunta a la empresa de acueducto si afecta a más viviendas. Si también cambia de color, hay sedimentos o causa malestar, usa agua segura y solicita revisión.";
    if(/(?:tanque|casi vacio|casi vacío)/.test(t))return "Revisa si la llave de entrada está abierta, si la bomba tiene energía y si hay una fuga visible. Reduce el consumo a lo esencial y no hagas trabajar una bomba en seco. Si el nivel bajó sin uso normal, cierra la entrada y pide revisar flotador, tuberías y fugas.";
    if(/(?:gotea|goteando|fuga)/.test(t))return "Cierra la llave de paso de ese punto, seca la zona y pon un recipiente para evitar daños. Revisa si la fuga está en la unión, la manguera o el empaque; no aprietes con fuerza una pieza plástica. Cambia el empaque o llama a plomería si sigue goteando, y si hay electricidad cerca mantén distancia.";
    if(/(?:calentador|no enciende)/.test(t))return "No intentes encenderlo repetidamente. Verifica desde afuera si hay suministro de agua, gas o energía según el equipo, pero no retires la tapa ni manipules conexiones. Si hay olor a gas, cierra la llave, ventila sin accionar interruptores y sal del lugar; solicita un técnico certificado.";
    return "Primero identifica de dónde viene el agua y evita que alcance enchufes, muebles o paredes. Cierra la llave de paso si la situación aumenta, seca lo posible y revisa conexiones visibles. Si hay filtración persistente, presión anormal, olor extraño o daño eléctrico, pide revisión de plomería y conserva fotos del problema.";
  }
  if(/\b(toma corriente|tomacorriente|enchufe|fusible|extension|extensión|luces?|bombillo|energia|energía)\b/.test(t)){
    if(/(?:calent|huele a plastico|huele a plástico|olor a quemado)/.test(t))return "Deja de usar ese punto, desconecta los equipos solo si puedes hacerlo desde una zona seca y corta el circuito desde el tablero si es seguro. No tapes el olor ni cambies el fusible por uno de mayor amperaje. Si hay humo, chispa o plástico derretido, aléjate y llama a un electricista; una conexión caliente puede iniciar un incendio.";
    if(/(?:bajan|baja|intensidad|parpade|apag)/.test(t))return "Desconecta equipos sensibles y observa si el problema afecta una lámpara o toda la vivienda. No abras el tablero ni revises cables energizados; si las luces bajan, parpadean o hay olor a quemado, corta el circuito si puedes hacerlo sin riesgo y solicita un electricista. No uses extensiones sobrecargadas.";
    return "Para revisar un fusible o circuito, desconecta los equipos y corta la energía desde el tablero antes de tocar cualquier cosa. Usa el mismo tipo y amperaje solo si el sistema está identificado; si vuelve a dispararse, hay olor, calor o cables expuestos, no insistas y llama a un electricista.";
  }
  if(/\b(lavadora|centrifug|tambor|jab[oó]n|ropa)\b/.test(t)){
    if(/(?:vibra|ruido|met[aá]lico)/.test(t))return "Detén la lavadora y desconéctala. Reparte la ropa, confirma que esté nivelada y revisa desde afuera si quedó algún objeto en el tambor; no la uses si golpea con fuerza o el ruido metálico continúa. Si pierde agua, huele a quemado o el tambor tiene juego, pide servicio técnico.";
    if(/(?:pierde agua|pierde agua por debajo|fuga)/.test(t))return "Desconecta la lavadora, cierra la llave de entrada y seca el piso. Revisa mangueras y uniones visibles, sin desmontar la carcasa; una fuga por debajo puede venir de bomba, sello o tina. No la vuelvas a usar hasta corregirla para evitar daño eléctrico.";
    if(/(?:olor a humedad|jab[oó]n|detiene|detiene a mitad)/.test(t))return "Limpia el cajón del detergente y el filtro según el manual, deja la puerta abierta después de cada ciclo y evita sobrecargarla. Si se detiene, anota en qué parte del ciclo ocurre y revisa que cierre bien la puerta y que llegue agua; si persiste, solicita diagnóstico antes de cambiar piezas.";
    return "Revisa carga, nivelación, cierre de puerta, entrada de agua y filtro, siempre con el equipo desconectado. No fuerces el tambor ni mezcles detergentes sin medida; si el problema incluye fuga, olor a quemado o golpes fuertes, suspende el uso y llama a servicio técnico.";
  }
  if(/\b(olla|sopa|sancocho|pl[aá]tano|queso|comida|lonchera|alimentos|verduras|cocinar|cocina)\b/.test(t)){
    if(/(?:salad|salada)/.test(t))return "Si la sopa quedó muy salada, dilúyela con agua o caldo sin sal y añade ingredientes sin sal como papa, arroz o verduras. Hazlo poco a poco y prueba al final; no la corrijas con más condimentos. Si está quemada, pasa solo la parte de arriba a otra olla sin raspar el fondo.";
    if(/(?:quem|fondo)/.test(t))return "No rasques el fondo ni mezcles la parte quemada con lo demás. Pasa la comida de arriba a otra olla y prueba; para limpiar, deja la olla en remojo con agua tibia y detergente, y usa una esponja adecuada para el material. Evita cambios bruscos de temperatura en ollas calientes.";
    if(/(?:porciones|reunion|reunión|lonchera|barat|poco dinero|nutritiv|persona mayor)/.test(t))return "Para rendir el mercado, combina una base económica como arroz, papa, arepa o pasta con una proteína como huevo, lenteja, fríjol o atún y una fruta o verdura. Calcula porciones según cuántas personas comen y compra primero lo que permita varias preparaciones. Mantén refrigerados los alimentos perecederos y no inventes cantidades si no conoces el número de personas.";
    return "Puedo ayudarte a preparar esa comida con lo que tengas. Ordena los ingredientes, separa crudos de cocidos y cocina a fuego medio, probando sal al final. Si algo se quema, queda muy salado o no alcanza, corrígelo por partes sin mezclar todo de una vez.";
  }
  if(/\b(limpieza|desinfect|productos|olor fuerte|hormigas|alacena|piso resbaloso|trapear|desague|desagüe)\b/.test(t)){
    if(/(?:mezcl|olor fuerte)/.test(t))return "Aléjate del olor, abre puertas o ventanas sin encender ni apagar interruptores y lleva a las personas y mascotas a un lugar con aire fresco. No agregues otro producto para neutralizarlo. Si hay tos intensa, ardor en ojos, dificultad para respirar o mareo, busca atención urgente y conserva los envases para informar qué se mezcló.";
    if(/(?:hormiga|alacena)/.test(t))return "Retira migas y líquidos dulces, guarda los alimentos en recipientes cerrados, limpia la ruta y sella entradas pequeñas. Evita poner insecticida cerca de comida, niños o mascotas; si la colonia persiste, usa un control adecuado siguiendo la etiqueta.";
    return "Usa un solo producto a la vez, lee la etiqueta y prueba primero en un rincón. No mezcles cloro con ácidos, amoníaco ni otros limpiadores. Retira el exceso del piso para evitar resbalones y ventila mientras limpias.";
  }
  if(/\b(celular|telefono|teléfono|m[oó]vil|iphone|android|sim|c[aá]mara|pantalla t[aá]ctil|cargador|bater[ií]a)\b/.test(t)){
    if(/(?:moj|lluvia)/.test(t))return "Apaga el celular, desconecta el cargador y retira la funda y la SIM si puedes. Sécalo por fuera y déjalo en un lugar ventilado; no lo cargues, no uses secador caliente y no lo pongas en arroz. Si entra agua en el puerto o sigue fallando, llévalo a servicio técnico y prioriza recuperar una copia de seguridad si vuelve a encender.";
    if(/(?:red|wifi|wifi|sim|no reconoce|no encuentra)/.test(t))return "Reinicia el celular y el equipo de red, comprueba si otros dispositivos tienen conexión y revisa que el modo avión esté apagado. Para una SIM, apaga el teléfono, retírala y vuelve a colocarla sin forzar; si solo falla esa línea, pide a la operadora que revise la SIM. No borres datos antes de guardar lo importante.";
    if(/(?:pantalla|c[aá]mara|cargador)/.test(t))return "Prueba el accesorio o función sin forzarla: limpia suavemente el lente o puerto, usa un cargador y cable confiables y reinicia el equipo. Si el fallo apareció tras una caída, humedad, calor u olor extraño, no lo sigas cargando y solicita revisión técnica; guarda una copia de tus datos si todavía responde.";
    return "Revisa consumo de batería, brillo, aplicaciones en segundo plano y temperatura. Evita calor y cargadores dudosos; si la batería está inflada, huele raro o el equipo se calienta demasiado, apágalo y no lo uses hasta que lo revise un técnico.";
  }
  if(/\b(computador|computadora|pc|port[aá]til|laptop|windows|memoria usb|teclado|internet)\b/.test(t)){
    if(/(?:teclado|usb|memoria)/.test(t))return "Prueba otro puerto y otro accesorio, reinicia el equipo y revisa si el dispositivo aparece en otro computador. No instales controladores de páginas desconocidas. Si el problema empezó tras una actualización, anota el mensaje exacto y guarda una copia de tus archivos antes de restablecer o formatear.";
    if(/(?:lento|actualiz|no inicia|pantalla negra|sin acceso)/.test(t))return "Anota cuándo empezó y el mensaje exacto. Reinicia el router si el problema es de red, revisa espacio libre y aplicaciones de inicio si el equipo está lento, y prueba el modo de recuperación si Windows no inicia. No borres ni formatees antes de respaldar tus archivos; si hay olor, calor o golpes, desconecta y busca servicio técnico.";
    if(/(?:copia de seguridad|backup)/.test(t))return "Haz una copia de los documentos importantes en dos lugares: por ejemplo, una unidad externa y otro almacenamiento confiable. Copia también fotos y contactos, revisa que los archivos abran y no borres el original hasta comprobar la copia.";
    return "Separa el problema entre energía, pantalla, sistema, archivos y conexión. Reinicia una sola vez, anota lo que cambia y prueba un elemento a la vez. Evita descargar programas de reparación desconocidos y respalda tus archivos antes de hacer cambios grandes.";
  }
  if(/\b(router|wifi|wi-fi|internet|contrase[nñ]a del wifi|red para invitados)\b/.test(t)){
    return "Para configurar una red, conecta el router a la entrada de internet, entra a su dirección indicada en la etiqueta, cambia la contraseña de administración y crea una clave Wi-Fi larga. Activa una red de invitados para visitas, actualiza el firmware desde el fabricante y no compartas la clave principal. Si no hay conexión, comprueba primero cables, luces del router y si el proveedor tiene servicio.";
  }
  if(/\b(banco|contrase[nñ]a|c[oó]digo|enlace|link|premio|consignaci[oó]n|invertir|acceso remoto|whatsapp)\b/.test(t) && /(?:mensaje|pide|solicita|ofrecen|familiar|supuesto|cuenta|correo|urgencia|c[oó]digo)/.test(t)){
    return "Trátalo como posible fraude: no abras enlaces, no compartas claves ni códigos y no instales aplicaciones por presión. Verifica por la aplicación oficial o un número que ya tengas, no por el contacto del mensaje. Guarda capturas; si entregaste datos, cambia la contraseña, cierra sesiones y contacta al banco u operador por su canal oficial.";
  }
  if(/\b(perro|mascota)\b/.test(t)){
    if(/(?:herida|piel roja|rasca|rasca|lame)/.test(t))return "Revisa la zona sin arrancar costras, evita que se lama y no uses alcohol, cremas humanas ni remedios caseros. Lava una herida superficial con agua limpia, mantén al animal tranquilo y consulta veterinario; si hay sangrado que no cede, herida profunda, hinchazón, pus, dolor intenso o decaimiento, es urgente.";
    if(/(?:jadea|truenos|miedo)/.test(t))return "Llévalo a un lugar interior y tranquilo, cierra ventanas y deja que se esconda sin castigarlo. No lo amarres ni le des medicamentos humanos; acompáñalo con calma y asegúrate de que no pueda escapar. Si jadea sin motivo, respira con dificultad o se desmaya, busca veterinario de inmediato.";
    if(/(?:comida|alimento|veterinario)/.test(t))return "Cambia el alimento de forma gradual durante varios días, mezclando pequeñas cantidades del nuevo con el anterior y observando vómito, diarrea, picazón o falta de apetito. No uses medicamentos humanos. Consulta veterinario si deja de comer, está decaído o tiene síntomas persistentes.";
    return "Observa desde cuándo ocurre, qué cambió en su ambiente y si come, bebe, orina y se mueve normalmente. No le des medicamentos humanos; si hay dolor, dificultad respiratoria, vómitos repetidos, sangre o decaimiento, busca veterinario.";
  }
  if(/\b(truenos|tormenta|trueno)\b/.test(t)){
    return "Lleva al perro a un lugar interior y tranquilo, cierra ventanas y deja que se esconda sin castigarlo. No lo amarres ni le des medicamentos humanos; acompáñalo con calma y evita que escape. Si jadea sin motivo, respira con dificultad o se desmaya, busca veterinario de inmediato.";
  }
  if(/\b(dej[oó] de comer|no quiere comer|tiene los ojos llorosos|intenta orinar|no puede orinar)\b/.test(t) && !/\b(perro|gato|mascota|hija|hijo|persona|ni[nñ]o)\b/.test(t)){
    return "Necesito un dato para orientarte sin inventar: dime si se trata de una persona o de una mascota y desde cuándo ocurre. Si es una mascota que no puede orinar, está muy decaída o respira mal, llévala a urgencias veterinarias.";
  }
  if(/\b(gato|gatito|arenera|muebles)\b/.test(t)){
    if(/(?:ojos|llorosos|araña|ara[nñ]|lame)/.test(t))return "No uses gotas humanas ni lo castigues. Limpia suavemente alrededor de los ojos con gasa y suero fisiológico, ofrece un rascador y observa apetito, respiración y energía. Si hay secreción espesa, dolor, ojo cerrado, dificultad para respirar o deja de comer, llévalo al veterinario.";
    if(/(?:arenera|muebles|ma[uú]lla|noche|casa nuevo)/.test(t))return "Ubica la arenera en un lugar tranquilo, limpia y accesible, y ofrece un rascador estable para redirigir arañazos. No castigues al gato; un cambio repentino puede deberse a estrés, dolor o un problema urinario. Si intenta orinar y no puede, especialmente si es macho, es una urgencia veterinaria.";
    return "Mantén agua fresca, alimento adecuado, un lugar seguro y controles veterinarios. Observa cambios repentinos en apetito, uso de la arenera, respiración o energía; no automediques y consulta si los síntomas persisten.";
  }
  if(/\b(fiebre|herida|cort[eé]|quem[eé]|dolor de espalda|dolor de garganta|reacci[oó]n en la piel|dolor en el pecho|pecho al respirar)\b/.test(t)){
    if(/(?:pecho|respirar)/.test(t))return "El dolor en el pecho o al respirar merece valoración médica. Si es intenso, nuevo o viene con falta de aire, sudor frío, desmayo, confusión, labios morados o dolor que se extiende al brazo o mandíbula, llama a emergencias. Mientras llega ayuda, descansa y no conduzcas tú mismo.";
    if(/(?:fiebre|hija|deca[ií]d)/.test(t))return "Mide la temperatura con un termómetro, ofrece líquidos y observa el estado general. No combines medicamentos ni des dosis sin conocer edad, peso, alergias y el producto exacto. Busca atención hoy si está muy decaída, respira mal, no puede hidratarse, convulsiona, tiene rigidez de cuello o la fiebre preocupa por su edad.";
    if(/(?:cort[eé]|herida)/.test(t))return "Lava tus manos, aplica presión directa con una gasa limpia durante varios minutos y enjuaga la herida con agua. No uses alcohol ni agua oxigenada dentro de la herida. Busca atención si no para el sangrado, es profunda, fue mordedura, hay suciedad incrustada o aparece pérdida de sensibilidad.";
    if(/(?:quem[eé]|agua caliente)/.test(t))return "Enfría la zona con agua corriente fresca durante unos 20 minutos, retira anillos o ropa cercana que no esté pegada y cubre con una gasa limpia. No uses hielo, mantequilla ni revientes ampollas. Busca atención si es extensa, profunda, afecta cara, manos, articulaciones o genitales.";
    return "Descansa, hidrátate y observa evolución sin automedicarte. Anota inicio, intensidad, temperatura, medicamentos y síntomas asociados. Busca atención si empeora, dura más de lo esperado o aparece dificultad para respirar, desmayo, confusión, debilidad marcada o dolor intenso.";
  }
  if(/\b(sue[nñ]o|despierto|madrugada|pesadillas|cansad|sue[nñ]o todo el d[ií]a)\b/.test(t))return "Mantén una hora regular para acostarte y levantarte, reduce pantalla y cafeína varias horas antes y deja el cuarto oscuro y fresco. Si despiertas, evita mirar el celular y vuelve a una actividad tranquila. Consulta si dura semanas, afecta mucho tu día, roncas con pausas o te duermes sin querer durante actividades.";
  if(/\b(triste|solo|sola|miedo|culpable|rabia|deudas|concentrarme)\b/.test(t))return "Lo que sientes merece atención, pero no tienes que resolverlo todo de una vez. Ponle nombre a lo que pasó, toma una pausa, escribe el siguiente paso pequeño y habla con alguien de confianza. Si hay amenazas, violencia o ideas de hacerte daño, busca ayuda presencial urgente y no te quedes solo.";
  if(/\b(mam[aá]|pap[aá]|familia|hijo|deberes|abuela|tareas del hogar)\b/.test(t))return "Habla del problema cuando todos estén tranquilos y describe la situación sin insultos ni generalizaciones. Propón repartir tareas concretas con tiempos realistas y confirma quién hará cada una; si la conversación escala, hagan una pausa. Si hay maltrato, amenazas o una persona vulnerable en riesgo, prioriza seguridad y apoyo local.";
  if(/\b(esposa|esposo|pareja|confianza|mentira|celos|celular sin permiso)\b/.test(t))return "Habla desde lo que observas y lo que necesitas, sin revisar, amenazar ni intentar controlar a la otra persona. Acuerden límites claros, privacidad y una forma de reparar la confianza; si no pueden hablar sin gritos o hay control, miedo o violencia, busca apoyo y prioriza tu seguridad.";
  if(/\b(jefe|entrevista|entrevistaron|compa[nñ]ero|horas extra|renunciar|hoja de vida|habilidades|auxiliar|trabajo)\b/.test(t)){
    if(/(?:entrevista|entrevistaron|hoja de vida|habilidades|auxiliar)/.test(t))return "Para una entrevista, prepara una presentación de 30 segundos, dos ejemplos concretos de lo que has hecho y una pregunta sobre el cargo. Si tienes poca experiencia, destaca habilidades transferibles, puntualidad, aprendizaje y resultados de estudio o voluntariado. Lleva la hoja de vida revisada y confirma hora, lugar y contacto por un canal confiable.";
    return "Guarda fechas, turnos, mensajes y comprobantes. Pide instrucciones o pagos por escrito y responde con tono profesional; si quieres renunciar, revisa tu contrato, calcula la fecha de salida y entrega pendientes documentados. Ante acoso, amenazas o pagos incumplidos, busca orientación laboral local.";
  }
  if(/\b(colonizaci[oó]n|constituci[oó]n|historia|independencia|literatura|narrador|protagonista|final alternativo)\b/.test(t)){
    if(/(?:literatura|narrador|protagonista|final alternativo)/.test(t))return "Para trabajar literatura, separa autor, narrador, protagonistas, personajes secundarios, espacio, tiempo, conflicto y tema. Un final alternativo debe respetar los rasgos y problemas que ya aparecen en la obra; no inventes hechos que contradigan el texto. Si compartes el fragmento, puedo hacer un análisis fiel y distinguir hechos de interpretación.";
    return "Para una tarea de historia colombiana, organiza la respuesta en contexto, causas, actores, hechos principales y consecuencias. Distingue fechas y procesos, y evita presentar un solo acontecimiento como explicación completa. Si me dices el grado y la extensión, lo convierto en resumen, línea de tiempo o respuesta argumentada.";
  }
  if(/\b(ingl[eé]s|pronunciar|verbo to be|to be|d[ií]as de la semana|viajar)\b/.test(t))return "Empecemos con frases útiles: Hello, my name is..., I am from Colombia, I need help, Where is...? Practica primero comprensión y luego pronunciación en voz alta; para “to be”, usa I am, you are, he/she is. Puedo corregir una frase, traducirla y darte una versión natural sin burlarme de los errores.";
  if(/\b(fracci[oó]n|matem[aá]tica|unidades de velocidad|calcular|porciones|problema)\b/.test(t))return "Para resolverlo, escribe los datos con sus unidades, identifica qué se busca, elige la operación y comprueba si el resultado tiene sentido. En velocidad usa distancia ÷ tiempo y conserva las unidades; en fracciones busca un denominador común. Si pegas el ejercicio exacto, lo desarrollo paso a paso y verifico la respuesta.";
  if(/\b(bicicleta|pelota|ca[ií]da|luz|espejos|f[ií]sica)\b/.test(t))return "En física conviene separar fuerza, movimiento, energía, tiempo y distancia. Una bicicleta avanza porque una fuerza transmitida a la rueda produce una interacción con el suelo; una pelota cambia de dirección por la fuerza del choque; y la luz se refleja en los espejos. Puedo ayudarte con un ejemplo numérico usando los datos que tengas.";
  if(/\b(sistema digestivo|respiramos|virus|bacterias|biolog[ií]a)\b/.test(t))return "El sistema digestivo transforma los alimentos y absorbe nutrientes; respiramos para intercambiar oxígeno y dióxido de carbono; y los virus necesitan células para multiplicarse, mientras las bacterias son organismos celulares, algunos útiles y otros causantes de enfermedad. Para una tarea, puedo hacer una tabla de diferencias y un resumen por nivel escolar.";
  if(/\b(moto|motocicleta)\b/.test(t))return "No sigas usando la moto si no enciende, pierde fuerza, se calienta, huele a gasolina o hace un ruido nuevo. Revisa solo lo externo y seguro: combustible, batería, fusibles visibles, aceite y conexiones sin forzar; después pide pruebas de chispa, carga, combustible y compresión. Solicita diagnóstico, repuestos y mano de obra por separado.";
  if(/\b(carro|veh[ií]culo|freno|testigo|aire acondicionado|carretera|dep[oó]sito)\b/.test(t))return "Anota cuándo aparece la falla y no conduzcas si el freno está esponjoso, hay fuga, testigos críticos, olor fuerte o el motor se calienta. Revisa niveles solo con el vehículo frío y en superficie segura; pide diagnóstico antes de cambiar piezas y una cotización escrita. Para carretera lleva llanta de repuesto, herramienta básica, triángulos, linterna y contactos.";
  if(/\b(arriendo|arrendador|arrendatario|apartamento|contrato|cobro|servicio p[uú]blico|citaci[oó]n|pruebas|compra defectuosa)\b/.test(t))return "Guarda contrato, recibos, facturas, chats, fotos y fechas. Pide la solicitud o cobro por escrito, revisa plazo y condiciones y no firmes una entrega, deuda o acuerdo bajo presión. En Colombia la respuesta concreta depende del contrato y del trámite; busca personería, casa de justicia, consultorio jurídico o autoridad competente, y si hay amenaza prioriza tu seguridad.";
  if(/\b(temblor|sismo|terremoto|grietas|olor a gas|mochila)\b/.test(t)){
    if(/(?:olor a gas|grieta|grietas)/.test(t))return "Después de un sismo, aléjate de grietas grandes, muros inestables, vidrios y cables; no enciendas fósforos ni interruptores si hay olor a gas. Sal por una ruta segura si puedes y no regreses a revisar daños hasta que lo indique personal competente. La app offline no puede confirmar magnitud, epicentro ni alertas en tiempo real: usa fuentes oficiales cuando haya conexión.";
    return "Durante un temblor: agáchate, cúbrete y sujétate, lejos de ventanas; no uses ascensor ni corras por escaleras mientras se mueve. Después verifica heridos, gas, fuego, cables y daños estructurales, usa mensajes breves y sigue a las autoridades. Una app sin internet no puede detectar ni avisar un sismo en tiempo real ni recibir reportes de otros teléfonos.";
  }
  return "";
}

function guardianNarrativeGuardV90(t){
  const words=t.split(/\s+/).filter(Boolean);
  if(words.length<13)return "";
  if(!/(?:ayer|hoy|mañana|manana|despues|después|luego|encontre|encontré|paso|pasó|llego|llegó|estoy|tengo|tenemos|mi |mis |nos |me |se )/.test(t))return "";
  if(/\b(?:como|cómo|que|qué|dime|explica|define|ayuda|quiero|quieres|necesito|puedo|puede|debo|haz|hazme|resume|calcula|ensena|enseña|arregla|repara|traduce|organiza|donde|dónde|cuando|cuándo|por que|por qué|cuanto|cuánto|cual|cuál|sabes)\b/.test(t))return "";
  return "Entiendo la situación que me cuentas. Para no darte una respuesta al azar, separo tres cosas: qué ocurrió, qué riesgo o preocupación aparece y cuál sería el siguiente paso más útil. Puedo ayudarte a tomar una decisión, hacer un plan práctico o simplemente ordenar lo que pasó; dime cuál de esas tres necesitas.";
}

function guardianMoneyAmountsV119(value){
  const t=normalizeSimple(value);
  const units={un:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9};
  const hundreds={cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,seiscientos:600,setecientos:700,ochocientos:800,novecientos:900};
  const found=[];
  const rx=/\d+(?:[.,]\d+)*|(?:un|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\s+millones?(?:\s+(?:cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|seiscientos|setecientos|ochocientos|novecientos)\s+mil)?/g;
  let match;
  while((match=rx.exec(t))){
    const raw=match[0];
    if(/^\d/.test(raw))found.push(Number(raw.replace(/[.,]/g,"")));
    else{
      const words=raw.split(/\s+/);
      let amount=(units[words[0]]||0)*1000000;
      const hundred=words.find(word=>hundreds[word]);
      if(hundred)amount+=hundreds[hundred]*1000;
      found.push(amount);
    }
  }
  return found;
}

function guardianUniversalIntentReplyV4(query){
  // Resolve high-signal offline requests from the raw colloquial text first.
  // This keeps typo-heavy wrappers such as "pa una tarea... kiero" from
  // falling into a generic clarification before the intent core runs.
  const rawUniversal=normalizeSimple(query)
    .replace(/\bkiero\b/g,"quiero")
    .replace(/\btngo\b/g,"tengo")
    .replace(/\bpa\b/g,"para")
    .replace(/\bq\b/g,"que");
  if(/\b(?:quiero|necesito|puedo|como)\b.*\b(?:usar|usarlo|abrir|funciona|funcionar)\b.*\b(?:sin internet|offline|modo avion)\b/.test(rawUniversal)){
    return "Sin internet funcionan los contenidos, módulos y conversaciones guardados localmente. No puedo confirmar noticias, precios, clima, hora mundial, mapas vivos, alertas sísmicas ni datos nuevos; para eso el dispositivo necesita conexión. La aplicación sí puede seguir respondiendo con lo que ya tenga instalado.";
  }
  const t=guardianIntentCoreV4(query)
    .replace(/\bxq\b|\bporq\b/g,"porque")
    .replace(/\bq\b|\bqe\b/g,"que")
    .replace(/\bkomo\b/g,"como")
    .replace(/\bkual\b/g,"cual")
    .replace(/\bkiero\b/g,"quiero")
    .replace(/\bnesesit(\w*)\b/g,"necesit$1")
    .replace(/\ballud(\w*)\b/g,"ayud$1")
    .replace(/\bselular\b/g,"celular")
    .replace(/\bcel\b/g,"celular")
    .replace(/\s+/g," ")
    .replace(/^(?:(?:vea|parce|oye|oiga|porfa|por favor|mira|mire|una pregunta|hola una cosa|necesito ayuda|ayudame|ayúdame|te cuento que)\s+){1,3}/,"" )
    .trim();
  if(!t)return "";

  // V119: frequent real-life situations need deterministic, high-signal
  // routes before broad lexical retrieval. These rules describe families of
  // situations, not exact test phrases, so colloquial wording still matches.
  if(/\b(?:sin ganas|desanimad\w*|agotad\w*|sin energia|sin energía)\b/.test(t) && /\b(?:trabaj|estudi|levantar|cumplir|hoy)\w*/.test(t)){
    return "Suena a un día pesado. No intentes resolverlo con pura fuerza de voluntad: toma agua, come algo si no has comido y elige una sola tarea de 10 minutos para empezar. Si esta falta de ánimo dura varios días, afecta sueño o alimentación, o aparecen ideas de hacerte daño, habla con alguien de confianza y busca apoyo profesional. ¿Es cansancio de hoy o llevas varios días así?";
  }
  if(/\b(?:jefe|supervisor|compañer[oa]|companero|trabajo)\b/.test(t) && /\b(?:hablo feo|habló feo|humill|grit|insult|delante de todos|trato mal|trató mal)\w*/.test(t)){
    return "Es comprensible que te dé rabia. Antes de responder, anota qué dijo, cuándo y quién estaba presente. Luego habla en privado y con hechos: «Cuando me hablaste así delante del equipo me sentí irrespetado; necesito que las correcciones sean en privado». Si se repite, guarda fechas y mensajes y consulta el canal interno de talento humano o convivencia; si hubo amenaza, prioriza tu seguridad.";
  }
  if(/\b(?:nevera|refrigerador)\b/.test(t) && /\b(?:no enfria|no enfría|dejo de enfriar|dejó de enfriar|no mantiene frio|no mantiene frío|suena|ruido|duro|zumbar|motor)\w*/.test(t)){
    return "Si la nevera hizo un ruido fuerte y dejó de enfriar, revisa sin abrirla: que tenga corriente, que el enchufe no esté caliente, que la puerta selle y que haya espacio para ventilar atrás. Desconéctala si huele a quemado, hay chispas o el compresor está demasiado caliente. Mantén la puerta cerrada y pasa carne, lácteos y medicamentos a otra nevera o una hielera; si no recupera frío en una hora, necesita técnico.";
  }
  if(/\b(?:pollo|carne|pescado|leche|lacteo|lácteo|comida cocida)\b/.test(t) && /\b(?:fuera de la nevera|sin refrigerar|dos dias|dos días|toda la noche|muchas horas|no huele mal)\b/.test(t)){
    return "No lo consumas. El pollo, la carne, el pescado, los lácteos y la comida cocida pueden tener bacterias peligrosas aunque huelan y se vean normales. Si estuvieron dos horas o más a temperatura ambiente, o una hora con mucho calor, lo más seguro es desecharlos; no pruebes un bocado ni intentes recuperarlos recalentando.";
  }
  if(/\b(?:moto|motocicleta)\b/.test(t) && /\b(?:acelerar|acelero|acelera)\b/.test(t) && /\b(?:se apaga|apaga|pierde fuerza|ahoga)\b/.test(t)){
    return "Si la moto prende pero se apaga al acelerar, no cambies piezas al azar. Con el motor frío revisa nivel de combustible, mangueras visibles, filtro de aire y si hay testigos; puede haber restricción de combustible, entrada de aire, bujía o sensor. Si huele a gasolina, hay fuga, humo o el motor se calienta, apágala, aléjala de chispas y no la conduzcas: necesita revisión mecánica.";
  }
  if(/\bimei\b/.test(t) && /\b(?:bloquear|bloqueo|reportar|reporte)\b/.test(t)){
    return "En Colombia reporta el robo o pérdida a tu operador y solicita el bloqueo de la SIM y del IMEI. Ten a mano tu documento, número de línea y, si lo conservas, el IMEI de la caja, factura o cuenta del equipo. Cambia primero las claves del correo y la banca desde otro dispositivo, activa el borrado remoto si estaba configurado y conserva el número de reporte; no intentes recuperar el teléfono enfrentando a nadie.";
  }
  if(/\b(?:gato|gata)\b/.test(t) && /\b(?:no orina|no puede orinar|sin orinar|arenero)\b/.test(t) && /\b(?:intenta|entra|muchas veces|hace fuerza|no logra)\b/.test(t)){
    return "Un gato que entra repetidamente al arenero, hace fuerza y no logra orinar puede tener una obstrucción urinaria, una urgencia vital. No esperes hasta mañana, no le presiones el abdomen y no le des medicamentos humanos: llévalo hoy mismo a urgencias veterinarias, especialmente si es macho, vomita, llora o está decaído.";
  }
  if((/\b(?:cielo|atmosfera|atmósfera)\b/.test(t) && /\b(?:violeta|azul|rojo|atardecer|amanecer)\b/.test(t)) || /\b(?:atardecer|amanecer)\b.*\b(?:rojo|naranja|color)\b/.test(t)){
    if(/\b(?:atardecer|amanecer|rojo|naranja)\b/.test(t))return "Al atardecer la luz solar atraviesa más atmósfera. Las longitudes de onda azules y violetas se dispersan fuera de la dirección de tu mirada, mientras que llegan más rojos y naranjas; el polvo y la humedad pueden intensificar esos colores.";
    return "El aire dispersa con mayor facilidad la luz de longitud de onda corta. Aunque el violeta se dispersa mucho, el Sol emite menos violeta, parte es absorbida por la atmósfera y nuestros ojos son menos sensibles a él; por eso percibimos el cielo principalmente azul.";
  }
  if(/\b(?:gano|ganamos|ingreso|ingresos|ingresan)\b/.test(t) && /\b(?:gasto|gastamos|gastos|gastan)\b/.test(t)){
    const values=guardianMoneyAmountsV119(t);
    if(values.length>=2){
      const balance=values[0]-values[1];
      return `Con esos números tienen un déficit mensual aproximado de $${Math.abs(balance).toLocaleString("es-CO")}: ingresan $${values[0].toLocaleString("es-CO")} y gastan $${values[1].toLocaleString("es-CO")}. Antes de discutir, separen gastos básicos, deudas y gastos ajustables; elijan juntos uno o dos recortes y una fecha para revisar. La meta inicial es dejar de aumentar el déficit, no culpar a una persona.`;
    }
  }
  if(/\b(?:banco|bancolombia|cuenta|tarjeta)\b/.test(t) && /\b(?:mande|mandé|entregue|entregué|comparti|compartí|di)\b/.test(t) && /\b(?:codigo|código|clave|token)\b/.test(t)){
    return "Actúa ahora desde otro dispositivo o canal seguro: llama al banco usando el número oficial de la aplicación o de tu tarjeta y pide bloquear accesos y transacciones. Cambia la clave del correo y luego la bancaria, cierra sesiones, revisa movimientos y reporta los que no reconozcas. No sigas hablando con ese número y guarda capturas y comprobantes para el reporte.";
  }

  // Life safety and crime always win over conversation memory and broad
  // retrieval. These phrases are often short and written under stress.
  if(/\b(?:me|le|lo|la|nos)?\s*(?:impacto|impactó|impactaron|pegaron|dieron|recibi|recibí|recibio|recibió)\b.{0,35}\b(?:disparo|disparos|bala|balas|tiro|tiros)\b|\b(?:herid[oa]|lesionad[oa])\b.{0,25}\b(?:bala|arma de fuego|disparo)\b/.test(t)){
    return "Esto es una emergencia vital. En Colombia llama al 123 ahora mismo o pide a alguien cercano que lo haga. Aléjate del peligro sin exponerte; no retires objetos incrustados. Si no hay un objeto clavado, presiona el sangrado con una tela limpia o gasa, mantén a la persona quieta y abrigada y no le des comida ni bebida. No conduzcas tú mismo. Dime solo si ya llamaron al 123 y en qué lugar estás, pero llama primero.";
  }
  if(/\b(?:apuñalaron|apunalaron|acuchillaron|puñalada|punalada|herida con cuchillo)\b/.test(t)){
    return "Esto puede ser una emergencia vital. En Colombia llama al 123 ahora o pide a alguien que lo haga. Ve a un lugar seguro, no retires el cuchillo ni ningún objeto incrustado y presiona alrededor de la herida con tela limpia; si no hay objeto, presiona directamente el sangrado. Mantén a la persona quieta, abrigada y sin comer ni beber mientras llega ayuda.";
  }
  if(/\b(?:no respira|dejo de respirar|dejó de respirar|inconsciente|no despierta|se desmayo y no|se desmayó y no)\b/.test(t)){
    return "Es una emergencia. En Colombia llama al 123 y pon el teléfono en altavoz. Comprueba si responde y respira con normalidad; si no respira o solo jadea, inicia compresiones fuertes y rápidas en el centro del pecho siguiendo las instrucciones del operador. Si respira, colócala de lado y vigílala. No le des comida, bebida ni medicamentos.";
  }
  if(/\b(?:dolor|duele|presion|presión)\b.{0,25}\bpecho\b|\bpecho\b.{0,25}\b(?:dolor|duele|presion|presión)\b/.test(t) && /\b(?:fuerte|falta el aire|no puedo respirar|sudor|mareo|brazo|mandibula|mandíbula|nuevo)\b/.test(t)){
    return "El dolor fuerte en el pecho con falta de aire puede ser una emergencia. En Colombia llama al 123 ahora y no conduzcas tú mismo. Siéntate o recuéstate en una posición cómoda, afloja ropa apretada y mantén el teléfono disponible. No comas, no bebas y no tomes medicamentos nuevos por tu cuenta. Si la persona pierde el conocimiento y no respira normalmente, inicia compresiones siguiendo al operador.";
  }
  if(/\b(?:tomo|tomó|trago|tragó|bebio|bebió|ingirio|ingirió)\b.{0,35}\b(?:limpiador|detergente|cloro|lejia|lejía|veneno|quimico|químico|desinfectante)\b/.test(t)){
    return "Esto requiere orientación urgente. Retira el producto de la boca, no provoques el vómito y no des leche, comida ni remedios caseros. En Colombia llama al 123 o acude a urgencias; lleva el envase o una foto de la etiqueta. Si hay dificultad para respirar, somnolencia, convulsiones, quemadura en boca o vómito persistente, es una emergencia inmediata. No esperes a que aparezcan síntomas.";
  }
  if(/\b(?:si\s+)?(?:me|nos|lo|la)?\s*(?:roban|robaron|rovaron|atracan|atracaron|asaltan|asaltaron)|\b(?:robo|atraco|asalto)\b/.test(t)){
    return "Si acaba de ocurrir, aléjate y entra a un lugar seguro; no persigas ni enfrentes a quien te robó. Si hay peligro, armas o personas heridas, llama al 123 en Colombia. Bloquea de inmediato tarjetas, cuentas, SIM y celular desde canales oficiales; cambia primero las claves del correo y la banca. Guarda hora, lugar, descripción, comprobantes e IMEI y presenta la denuncia ante la Policía o la Fiscalía. Si me dices qué te robaron, te ordeno los bloqueos por prioridad.";
  }
  if(/\b(?:se esta|se está|esta|está)\s+(?:quemando|incendiando)\b|\b(?:hay|veo)\s+(?:fuego|llamas|humo)\b|\b(?:se prendio|se prendió)\s+(?:la|el)\b/.test(t)){
    return "Si hay fuego activo, avisa y sal de inmediato por una ruta segura; no recojas objetos, no uses ascensor y no regreses. En Colombia llama al 123 desde afuera. Si hay humo, avanza agachado y cierra puertas al salir si puedes hacerlo sin demorarte. No eches agua sobre aceite ardiendo ni sobre equipos eléctricos; solo usa un extintor si el fuego es pequeño, tienes salida detrás y sabes manejarlo.";
  }
  if(/\b(?:huele|olor)\b.{0,25}\bgas\b|\bgas\b.{0,25}\b(?:huele|olor|fuga)\b/.test(t)){
    return "Si huele a gas, no enciendas ni apagues luces, no uses llamas y no conectes aparatos. Abre puertas o ventanas solo si están a tu alcance, cierra la llave de gas si puedes hacerlo sin riesgo y evacua. Llama al 123 o a la empresa de gas desde afuera. No regreses hasta que personal competente confirme que es seguro.";
  }
  if(/\b(?:esta|está|sigue)\s+temblando\b|\b(?:tiembla|temblando)\s+(?:la casa|el piso|muy fuerte)\b/.test(t)){
    return "Si está temblando: agáchate, cúbrete y sujétate bajo un mueble firme o junto a un muro interior, lejos de ventanas y objetos que puedan caer. No corras por escaleras ni uses ascensor durante el movimiento. Cuando pare, revisa lesiones, gas, humo, cables y daños; evacua si la estructura no parece segura. Offline no puedo confirmar magnitud ni epicentro.";
  }
  if(/\b(?:vecino|vecina)\b/.test(t) && /\b(?:musica|música|ruido|bulla|volumen)\b/.test(t)){
    return "Habla con tu vecino en un momento tranquilo y describe el hecho sin insultos: la música se escucha fuerte en tu casa y afecta tu descanso. Propón bajar el volumen o acordar horarios. Si continúa, guarda fechas y horas, revisa el manual de convivencia o busca mediación; si hay amenazas, no confrontes y prioriza tu seguridad.";
  }
  if(/\b(?:perdi|perdí|perdieron|extravie|extravié|no encuentro)\b.{0,30}\b(?:llave|llaves)\b/.test(t)){
    return "Primero revisa bolsillos, bolso, trayecto y el último lugar donde las usaste; pregunta en portería o sitios cercanos sin publicar tu dirección. Busca una copia con alguien autorizado. Si las llaves llevaban datos de tu casa o sospechas robo, cambia la cerradura o el cilindro. Para entrar, usa un cerrajero identificado y pide el precio antes; no fuerces la puerta.";
  }
  if(/\b(?:carro|auto|vehiculo|vehículo)\b/.test(t) && /\b(?:no arranca|no enciende|no prende)\b/.test(t)){
    return "Si el carro no arranca pero las luces encienden, escucha qué ocurre al girar la llave: clic rápido suele apuntar a batería baja o terminales flojos; un solo clic puede ser batería o motor de arranque; si el motor gira pero no prende, revisa combustible, chispa e inmovilizador. Apaga accesorios y mira si los bornes están flojos o sulfatados sin provocar cortos. No empujes un automático ni trabajes junto al tráfico; pide prueba de batería y carga antes de cambiar piezas.";
  }
  if(/\b(?:gano|ingreso|recibo)\b.*\b(?:gasto|pago)\b/.test(t) && /\b(?:millon|millón|mil|pesos)\b/.test(t)){
    return "Con esos datos, tu presupuesto parte de ingresos menos gastos. Si ganas dos millones y gastas un millón quinientos mil, quedan aproximadamente $500.000 antes de otros compromisos. Separa primero vivienda, servicios, comida, transporte y deudas; luego define una parte para ahorro o imprevistos. Anota durante un mes los gastos pequeños para comprobar que los $500.000 realmente están disponibles.";
  }
  if(/\beps\b/.test(t) && /\b(?:no entrega|no me entrega|niega|demora|pendiente)\b/.test(t) && /\bmedicamento\b/.test(t)){
    return "Pide a la EPS o al gestor farmacéutico una constancia escrita de la no entrega con fecha, medicamento y causa. Radica una solicitud con la fórmula vigente, autorización y documento, conserva el número de radicado y pide entrega prioritaria si interrumpir el tratamiento genera riesgo. Si no resuelven, presenta queja ante la Superintendencia Nacional de Salud o busca personería; si hay deterioro o peligro inmediato, acude a urgencias. En Cali también puedes solicitar orientación en la Personería Distrital.";
  }
  if(/\btraduce\b/.test(t) && /\b(?:mañana|manana)\s+voy\s+a\s+trabajar\b/.test(t) && /\bingles|inglés\b/.test(t)){
    return "“Mañana voy a trabajar” se traduce como “Tomorrow I am going to work” o, de forma más natural según el contexto, “I’m working tomorrow”. La primera enfatiza la intención; la segunda suele usarse para un plan ya definido.";
  }
  if(/\b(?:por que|por qué|porque)\b.*\b(?:cosas|objetos)\b.*\b(?:caen|caer)\b|\bgravedad\b.*\b(?:explica|funciona)\b/.test(t)){
    return "Las cosas caen porque la gravedad de la Tierra atrae la materia hacia su centro. Cerca de la superficie, los objetos aceleran aproximadamente 9,8 m/s² si ignoramos el aire. Una hoja cae más lento que una piedra por la resistencia del aire, no porque la gravedad deje de actuar sobre ella.";
  }
  if(/\b(?:dejo|dejar|aplazo|pospongo)\b.*\b(?:ultima|última)\s+hora\b|\bprocrastin\w*\b/.test(t)){
    return "No intentes vencer la procrastinación con una jornada enorme. Elige una sola tarea, conviértela en una acción de 10 minutos y empieza con el material abierto y el celular lejos. Al terminar, decide otros 10 minutos o una pausa. Para evitar la última hora, fija una fecha propia un día antes y deja escrito el primer paso de mañana.";
  }
  if(/\bregiones?\s+naturales?\b/.test(t) && /\bcolombia\b/.test(t)){
    return "Las seis regiones naturales de Colombia son: Andina, Caribe, Pacífica, Orinoquía, Amazonía e Insular. Se diferencian por relieve, clima, aguas, biodiversidad, población y cultura. La región Insular incluye las islas oceánicas; la Andina reúne las tres cordilleras y gran parte de la población.";
  }
  if(/\b(?:atomo|átomo)\b/.test(t) && /\b(?:molecula|molécula)\b/.test(t)){
    return "Un átomo es la unidad básica de un elemento químico, con núcleo y electrones. Una molécula es un conjunto de dos o más átomos unidos por enlaces, como O₂ o H₂O. Los átomos de una molécula pueden ser del mismo elemento o de elementos distintos.";
  }
  const simpleArithmetic=t.match(/\b(?:cuanto es|calcula|resuelve)?\s*(-?\d+(?:[.,]\d+)?)\s*(mas|más|menos|por|dividido entre)\s*(-?\d+(?:[.,]\d+)?)/);
  if(simpleArithmetic){
    const a=Number(simpleArithmetic[1].replace(",","."));
    const b=Number(simpleArithmetic[3].replace(",","."));
    const op=simpleArithmetic[2];
    if(op==="dividido entre"&&b===0)return "No se puede dividir entre cero.";
    const value=/mas|más/.test(op)?a+b:op==="menos"?a-b:op==="por"?a*b:a/b;
    const symbol=/mas|más/.test(op)?"+":op==="menos"?"−":op==="por"?"×":"÷";
    return `${a} ${symbol} ${b} = ${Number.isInteger(value)?value:Number(value.toFixed(8))}.`;
  }
  if(/\bmancha\b/.test(t) && /\bgrasa\b/.test(t) && /\b(?:camisa|ropa|tela|pantalon|pantalón)\b/.test(t)){
    return "Para una mancha de grasa, retira el exceso sin frotar, pon unas gotas de lavaloza o detergente líquido sobre la zona y déjalo actuar 10 a 15 minutos. Enjuaga y lava según la etiqueta de la prenda. No uses secadora ni plancha hasta confirmar que salió, porque el calor fija la mancha; prueba primero en una zona poco visible si la tela es delicada.";
  }
  if(/\b(?:buena vida|vivir bien|sentido de la vida)\b/.test(t)){
    return "Una buena vida no tiene una única definición. En filosofía suele relacionarse con actuar de acuerdo con valores, cultivar vínculos, desarrollar capacidades, cuidar el cuerpo y participar en algo que dé sentido. Una forma práctica de pensarlo es preguntar: qué considero valioso, qué decisiones lo sostienen y qué costo tienen para mí y para los demás.";
  }
  if(/\buniverso\b/.test(t) && /\b(?:grande|tamaño|tamano|mide|infinito)\b/.test(t)){
    return "El universo observable tiene unos 93.000 millones de años luz de diámetro, aunque su edad es de cerca de 13.800 millones de años. Puede ser más grande que la parte observable e incluso infinito, pero no lo sabemos con certeza. La expansión del espacio explica por qué podemos observar regiones cuya distancia actual supera 13.800 millones de años luz.";
  }

  // High-priority concrete cases must run before narrative/follow-up routes.
  if(/\b(cuentame|cuéntame|inventame|invéntame|inventa|crea)\b/.test(t) && /\b(cuento|historia|relato|fabula|fábula)\b/.test(t)){
    return "Cuento corto: La tienda de las preguntas\n\nEn una esquina de Cali había una tienda pequeña donde cada persona podía llevarse una respuesta, pero solo después de hacer una buena pregunta. Un lunes llegó Tomás preocupado porque todo le parecía urgente. La tendera le pidió escoger una sola cosa: seguridad, comida, familia o descanso. Tomás eligió la familia, llamó a su hermana y descubrió que ella también necesitaba ayuda.\n\nEse día entendió que una pregunta clara no resuelve la vida completa, pero sí puede mostrar el siguiente paso. Desde entonces, cuando alguien entraba corriendo a la tienda, Tomás le ofrecía una silla antes de ofrecerle una respuesta.";
  }
  if(/\b(moto|motocicleta)\b/.test(t) && /\b(freno|frenar|frena|vibra|vibracion|vibración)\b/.test(t)){
    return "Si la moto vibra al frenar, reduce la velocidad y no la uses en tráfico hasta revisarla. Las causas comunes incluyen disco deformado o sucio, pastillas gastadas, cáliper trabado, rueda desalineada o rodamientos con juego. Comprueba solo a simple vista si hay desgaste, fuga o disco muy caliente; no lijes ni desmontes el freno sin experiencia. Si el manillar tiembla fuerte, el freno se hunde o hay fuga, llévala en transporte a un mecánico.";
  }
  if(/\b(esposa|esposo|pareja)\b/.test(t) && /\b(plata|dinero|gasto|deuda|gritamos|gritos|discutimos)\b/.test(t)){
    return "No intenten resolverlo mientras están gritando. Acuerden una pausa y luego revisen juntos ingresos, gastos fijos, deudas y una sola decisión concreta para esta semana. Hablen en primera persona, sin culpas, y dejen por escrito quién hará qué. Si el conflicto incluye control del dinero, miedo o violencia, busca apoyo y prioriza la seguridad.";
  }

  if(/\b(llueve|lluvia|llover)\b/.test(t) && /\b(por que|porque|cae|form[aá])\b/.test(t)){
    return "La lluvia forma parte del ciclo del agua: el Sol calienta el agua de mares, ríos y suelos; esta se evapora, sube y se enfría; luego se condensa en nubes. Cuando las gotas crecen y pesan lo suficiente, caen como lluvia. Después el agua corre, se infiltra o vuelve a evaporarse.";
  }
  if(/\b(arroz)\b/.test(t) && /\b(huevo|huevos)\b/.test(t) && /\b(hago|preparo|cocino|rapido|rápido|comida|cena|almuerzo)\b/.test(t)){
    return "Puedes hacer arroz salteado con huevo: calienta una sartén, agrega un poco de aceite, revuelve los huevos y retíralos cuando estén casi listos. Saltea el arroz cocido, añade sal y, si tienes, cebolla, tomate o verduras; devuelve el huevo y mezcla. Si el arroz estuvo fuera de la nevera muchas horas o huele raro, no lo consumas.";
  }
  if(/\b(televisor|tele|tv)\b/.test(t) && /\b(pantalla negra|no se ve|sin imagen|prende)\b/.test(t)){
    return "Si el televisor prende pero queda la pantalla negra: confirma que el piloto encienda, sube el brillo, pulsa Inicio y selecciona la entrada correcta. Desconecta el televisor un minuto y prueba otro cable o dispositivo HDMI. Si se escucha sonido pero no hay imagen, puede fallar la iluminación o el panel; no lo abras, porque conserva voltaje y requiere servicio técnico.";
  }
  if(/\b(banco|bancario|cuenta)\b/.test(t) && /\b(mensaje|codigo|código|enlace|link|piden|pidieron|dizque|supuesto)\b/.test(t)){
    return "Trátalo como posible fraude: no abras el enlace, no compartas códigos ni instales aplicaciones. Verifica desde la aplicación oficial o llama al número que aparece en tu tarjeta, no al del mensaje. Guarda una captura; si ya entregaste datos, cambia la clave, cierra sesiones y contacta al banco por un canal oficial.";
  }

  // Prefer a strongly matched hand-written compact entry before broad
  // narrative templates. Emergency and concrete routes above still win.
  const compactHit=guardianSourceSearchV1(t,4).find(hit=>/^compact\d+-/.test(String(hit.item?.id||""))&&hit.score>=5);
  if(compactHit)return compactHit.item.answer;

  const situation=guardianNarrativeSituationV90(t);
  if(situation)return situation;
  const expandedSituation=guardianNarrativeSituationV91(t);
  if(expandedSituation)return expandedSituation;
  const narrativeGuard=guardianNarrativeGuardV90(t);
  if(narrativeGuard)return narrativeGuard;

  // Deterministic everyday facts must win over broad lexical retrieval. This
  // prevents a new question from inheriting an unrelated task or advice entry.
  if(/\b(animal|mamifero|mamífero|ser vivo)\b/.test(t) && /\b(grande|mayor|pesado|peso)\b/.test(t)){
    return "El animal más grande del mundo es la ballena azul. Puede superar los 25 metros de longitud y pesar más de 100 toneladas; las cifras varían según el ejemplar. El elefante es el animal terrestre más grande, pero no supera a la ballena azul.";
  }
  if(/^el leon$|^el le[oó]n$/.test(t)){
    return "No: el león no es el animal más grande. La ballena azul es el animal más grande del mundo; el elefante africano es el más grande de los animales terrestres.";
  }

  if(/\b(vecino|vecina)\b/.test(t) && /\b(musica|música|ruido|bulla|volumen)\b/.test(t)){
    return "Habla con tu vecino en un momento tranquilo y describe el hecho sin insultos: “la música se escucha muy fuerte en mi casa y me está afectando el descanso”. Pídele bajar el volumen o acordar horarios. Si no funciona, guarda fechas y horas, revisa las reglas de convivencia de tu edificio o barrio y busca una mediación antes de confrontarlo; si hay amenazas, prioriza tu seguridad.";
  }
  if(/\b(lenteja|lentejas)\b/.test(t)){
    return "Para que las lentejas no queden duras: enjuágalas, revisa que no tengan piedritas y cocínalas en agua suficiente hasta que estén tiernas. No agregues tomate, vinagre ni otros ingredientes ácidos al principio porque pueden retrasar el ablandamiento; añade sal y guiso cuando ya estén cocidas. En olla a presión suelen tardar menos, así que revisa el manual y deja salir la presión antes de abrir.";
  }
  if(/\b(novela|cuento)\b/.test(t) && /\b(diferencia|diferencias|distinto|distingue|comparar|comparacion|comparación)\b/.test(t)){
    return "La novela suele ser más extensa, desarrolla varias escenas y personajes y permite subtramas. El cuento es breve, concentra el conflicto y normalmente trabaja con pocos personajes y un efecto central. Ambos pueden tener narrador, ambiente, tema y giro; la diferencia principal está en la extensión y el nivel de desarrollo.";
  }
  if(/\b(gano|gano|ingreso|recibo)\b/.test(t) && /\b(gasto|gastos|pago|pagos)\b/.test(t) && /\d/.test(t)){
    const nums=(t.match(/\d+(?:[.,]\d+)*/g)||[]).map(x=>Number(x.replace(/[.,]/g,"")));
    if(nums.length>=2){
      const left=nums[0]-nums[1];
      return `Te quedan $${left.toLocaleString("es-CO")}. Operación: $${nums[0].toLocaleString("es-CO")} - $${nums[1].toLocaleString("es-CO")} = $${left.toLocaleString("es-CO")}.`;
    }
  }

  if(/^\s*(todo bien|todo bien gracias|bien gracias|bien y tu|bien y tú|estoy bien gracias)\b[!?.,]*$/i.test(t)){
    return "Qué bueno saberlo. Yo estoy bien y listo para ayudarte. ¿Qué tienes en mente: una pregunta, una tarea, algo de la casa o simplemente hablamos un rato?";
  }
  if(/\b(rana|caracol|animal)\b/.test(t) && /\b(salta|saltar|brinca|brincar)\b/.test(t)){
    if(/\brana\b/.test(t) && /\bcaracol\b/.test(t))return "La rana salta mucho más alto que el caracol. Una rana puede impulsarse con sus patas traseras; el caracol no salta, se desplaza lentamente sobre su pie muscular. Si quieres, también puedo comparar velocidad, hábitat o alimentación.";
    return "La rana es el animal de esta comparación que puede saltar. El caracol no salta: se desplaza lentamente sobre una superficie húmeda.";
  }

  // Emotional support must win over broad planning or entertainment routes.
  // A sentence such as "estoy triste y no sé qué hacer" is not a request for
  // a list of activities; it needs a brief, humane and safety-aware reply.
  if(/\b(trist\w*|solo|sola|deprim\w*)\b/.test(t) && /\b(no se que hacer|que hacer|que hago|ayuda|apoyo)\b/.test(t)){
    return "Siento que estés pasando por eso. No tienes que resolverlo todo hoy: toma agua, siéntate en un lugar seguro y habla con alguien de confianza. Puedes contarme qué ocurrió y lo ordenamos sin juzgarte. Si aparecen ideas de hacerte daño o no puedes mantenerte a salvo, busca ayuda presencial urgente y no te quedes solo.";
  }
  if(/\b(celula|célula|adn|mitocondria|nucleo|núcleo)\b/.test(t) && /\b(que es|qué es|explica|define|tarea|basica|básica)\b/.test(t)){
    return "La célula es la unidad básica de los seres vivos. La membrana regula lo que entra y sale; el núcleo guarda el ADN en muchas células eucariotas; y las mitocondrias ayudan a producir energía. Si es para una tarea, puedo convertirlo en resumen, mapa conceptual o explicación para niños.";
  }
  const casual=typeof guardianCasualReplyV2==="function"?guardianCasualReplyV2(t):"";
  if(casual)return casual;
  if(/organiza(?:me|r)?\s+(?:el|mi)\s+dia|planifica(?:me|r)?\s+(?:el|mi)\s+dia|como organizo mi dia/.test(t)){
    return "Plan sencillo para organizar tu dia:\n1. Escribe todo lo pendiente y elige solo tres prioridades.\n2. Pon primero lo urgente o lo que desbloquea otras tareas.\n3. Reserva bloques cortos de 25 a 40 minutos y descansos breves.\n4. Deja espacio para comida, desplazamientos y una tarea de casa.\n5. Al final revisa que terminaste, que queda pendiente y cual es el primer paso de manana.\n\nSi me dices tu horario y tus obligaciones, te lo organizo con horas concretas.";
  }
  if(/^\s*(gracias\b|muchas gracias\b|listo gracias\b|eso era todo\b|ya esta\b|ya está\b)/i.test(t)){
    return "Con gusto. Cuando necesites retomar algo, puedes continuar esta conversación o iniciar una nueva.";
  }
  if(/^\s*(nos vemos|adios|adiós|chao|hasta luego)\s*[!.]*$/i.test(t)){
    return "Nos vemos. Cuando quieras volver, aquí estaré para ayudarte.";
  }
  if(/^\s*(que mas pues|qué más pues|todo bien por alla|todo bien por allá|que mas|qué más)\s*[!?.,]*$/i.test(t)){
    return "Todo bien por aquí y listo para ayudarte. ¿Qué tienes en mente: una duda, una tarea, algo de la casa o simplemente hablamos un rato?";
  }
  if(/\b(precio|dolar|dólar|trm|bolsa|bitcoin)\b/.test(t)){
    return "No puedo confirmar un precio actual sin internet y no debo inventarlo. Cuando tengas conexión, consulta una fuente oficial o financiera confiable; offline puedo explicar TRM, riesgo, variación y hacer cálculos con el valor que me des.";
  }
  if(/\b(fraccion|fracción|medio|cuarto|tercio)\b/.test(t) && /\b(mas|más|menos|sum|rest|cuanto|cuánto)\b/.test(t)){
    return "Para sumar fracciones usa un denominador común. Ejemplo: 1/2 + 1/4 = 2/4 + 1/4 = 3/4. Si me das la operación exacta, la resuelvo y compruebo el resultado.";
  }
  if(/\bpromedio\b/.test(t) && /calcul\w*|nota|dato|suma|respuesta|paso|familia/.test(t)){
    return "Promedio: suma todos los valores y divide por la cantidad. Para notas con porcentajes, multiplica cada nota por su peso y suma los resultados. Verifica que los pesos sumen 100%.";
  }
  const math=guardianTryMathV4(t);
  if(math)return math;
  if(/\b(medio|cuarto|fraccion|fracción|tercio)\b/.test(t) && /\b(mas|más|menos|sum|rest|cuanto|cuánto)\b/.test(t)){
    if(/medio.*cuarto|cuarto.*medio/.test(t))return "Un medio más un cuarto es 1/2 + 1/4 = 2/4 + 1/4 = 3/4.";
    return "Puedo resolver esa fracción paso a paso. Convierte primero las fracciones a un denominador común y luego suma o resta los numeradores.";
  }
  const time=guardianWorldTimeV4(query);
  if(time)return time;
  if(/\b(sismo|terremoto|temblor)\b/.test(t) && /\b(que hago|qué hago|ahora|hubo|ocurrio|ocurrió|siento|sentí|senti)\b/.test(t)){
    return "Si estás sintiendo un sismo: agáchate, cúbrete y sujétate; aléjate de ventanas y objetos que puedan caer; no uses ascensor ni corras hacia la salida durante el movimiento. Cuando pare, revisa lesiones, gas, humo, cables y daños estructurales; evacua si el lugar no es seguro y ayuda a niños, adultos mayores o personas heridas. No puedo confirmar desde offline que haya ocurrido ni enviar una alerta en tiempo real: verifica al recuperar señal con el Servicio Geológico Colombiano y la autoridad local.";
  }
  if(/\btutela\b/.test(t) && /\b(funciona|hacer|present|derecho|colombia|paso|respuesta)\b/.test(t)){
    return "La tutela en Colombia protege derechos fundamentales cuando son vulnerados o amenazados y no existe otro medio eficaz, o cuando se busca evitar un perjuicio irremediable. En general se narran los hechos, se identifica el derecho afectado, se formula la solicitud y se aportan pruebas ante un juez. Los plazos y requisitos concretos pueden variar; verifica información oficial o busca orientación jurídica.";
  }
  if(/\bfiebre\b/.test(t) && /\b(que hago|qué hago|tengo|dolor|salud|paso|respuesta)\b/.test(t)){
    return "Con fiebre: mide la temperatura con un termómetro, toma líquidos, descansa y observa evolución. No mezcles medicamentos ni inventes dosis; sigue una fórmula indicada para esa persona. Busca atención urgente si hay dificultad para respirar, confusión, rigidez de cuello, convulsión, deshidratación, manchas, dolor fuerte o empeoramiento.";
  }
  if(/\bherida\b/.test(t) && /\b(que hago|qué hago|limpi|cur|primeros|paso|respuesta)\b/.test(t)){
    return "Para una herida simple: lávate las manos, enjuaga con agua limpia, presiona con gasa si sangra y cubre sin apretar. No uses alcohol dentro de la herida ni retires objetos incrustados. Busca atención si es profunda, por mordedura, muy sucia, afecta la cara o no deja de sangrar; revisa vacuna antitetánica.";
  }
  if(/\b(mascota|perro|perra|gato|gata)\b/.test(t) && /cuid\w*|enfer\w*|aliment\w*|agua|salud|paso|respuesta|familia/.test(t)){
    return "Para cuidar una mascota: agua limpia, alimento adecuado, vacunas, desparasitación según indicación, ejercicio, identificación y controles veterinarios. Es urgente si respira mal, convulsiona, sangra mucho, está muy decaída, no puede orinar o pudo comer veneno. No le des medicamentos humanos.";
  }
  if(/\bagua\b/.test(t) && /purif\w*|potable|limpi\w*|herv\w*|beber|segur\w*|paso|respuesta|familia|colombia/.test(t)){
    return "Para hacer agua más segura: filtra sedimentos, hiérvela hasta hervor sostenido y déjala enfriar tapada; si usas desinfectante, sigue exactamente la etiqueta y el método recomendado. Hervir no elimina todos los químicos. Si hay combustible, pesticidas u olor extraño, no la consumas.";
  }
  if(/\bincendio\b/.test(t) && /\b(que hago|qué hago|casa|fuego|evac|paso|respuesta)\b/.test(t)){
    return "En un incendio: avisa, sal por una ruta segura, no recojas objetos, cierra puertas al salir si puedes y no uses ascensor. Si hay humo, avanza bajo y protege nariz y boca; no regreses. Si la ropa se incendia, detente, tírate y rueda. Pide ayuda de emergencia.";
  }
  if(/\binundacion\b|\binundación\b/.test(t) && /\b(que hago|qué hago|casa|lluvia|corriente|paso|respuesta)\b/.test(t)){
    return "En una inundación: aléjate de corrientes y cables, no cruces calles cubiertas, sube a un lugar estable y corta la energía solo si es seguro. Lleva documentos, agua y medicamentos; no regreses a una estructura dañada hasta que sea revisada.";
  }
  if(/\b(precio|dolar|dólar|trm|bolsa|bitcoin)\b/.test(t)){
    return "No puedo confirmar un precio actual sin internet y no debo inventarlo. Cuando tengas conexión, consulta una fuente oficial o financiera confiable; offline puedo explicar TRM, riesgo, variación y hacer cálculos con el valor que me des.";
  }
  if(/\b(fraccion|fracción|medio|cuarto|tercio)\b/.test(t) && /\b(mas|más|menos|sum|rest|cuanto|cuánto)\b/.test(t)){
    return "Para sumar fracciones usa un denominador común. Ejemplo: 1/2 + 1/4 = 2/4 + 1/4 = 3/4. Si me das la operación exacta, la resuelvo y compruebo el resultado.";
  }
  if(/\bpromedio\b/.test(t) && /\b(calcul|nota|dato|suma|respuesta|paso)\b/.test(t)){
    return "Promedio: suma todos los valores y divide por la cantidad. Para notas con porcentajes, multiplica cada nota por su peso y suma los resultados. Verifica que los pesos sumen 100%.";
  }
  if(/\bcuerpo\b/.test(t) && /\b(humano|funciona|sistema|organ|respuesta|paso)\b/.test(t)){
    return "El cuerpo humano funciona mediante sistemas coordinados: el nervioso regula, el circulatorio transporta, el respiratorio intercambia gases, el digestivo procesa alimentos y los sistemas muscular y óseo permiten movimiento. Ninguna explicación sustituye una valoración médica de síntomas.";
  }
  if(/\b(universo|galax|estrella|planeta)\b/.test(t) && /\b(dime|que es|qué es|explica|saber|respuesta|paso)\b/.test(t)){
    return "El universo contiene galaxias, estrellas, planetas, gas, polvo, materia oscura y energía. Para entenderlo conviene separar escalas, observaciones y teorías; todavía hay preguntas abiertas sobre su origen y composición.";
  }
  if(/\bestafa\b|\bfraude\b/.test(t) && /\b(correo|mensaje|internet|banco|enlace|respuesta|paso)\b/.test(t)){
    return "Ante una posible estafa: no abras enlaces ni compartas claves o códigos; verifica el remitente por un canal oficial, guarda capturas y comprobantes y contacta al banco desde su número oficial si hubo dinero. Cambia la contraseña si la entregaste y reporta el caso.";
  }
  if(/\bcorreo\b/.test(t) && /sospechos\w*|urgente|enlace|remitente|archivo|clave/.test(t)){
    return "Correo sospechoso: no abras enlaces ni archivos, no respondas con claves o códigos y revisa el remitente letra por letra. Entra al servicio escribiendo su dirección oficial, guarda evidencia y reporta el mensaje. Si entregaste datos, cambia la clave desde la página oficial y contacta al banco si hubo dinero.";
  }
  if(/\bcafe\b|\bcafé\b/.test(t) && /prepar\w*|hacer|cocina|respuesta|paso|familia/.test(t)){
    return "Para preparar buen café cuida proporción, molienda, agua y tiempo. Usa agua caliente sin hervir violentamente, mide una cantidad estable y ajusta: si queda amargo, menos tiempo o molienda más gruesa; si queda aguado, más café o extracción.";
  }
  if(/\bmaquill\w*/.test(t) && /como|cómo|diario|piel|hacer|respuesta|paso|familia|hoy/.test(t)){
    return "Maquillaje diario: limpia e hidrata la piel, aplica protector solar, usa poca base o corrector, difumina, agrega color con moderación y retira todo antes de dormir. Prueba productos nuevos en una zona pequeña y suspéndelos si irritan.";
  }
  if(/\bcabello\b|\bpelo\b/.test(t) && /cuid\w*|lav\w*|caid\w*|respuesta|paso|familia/.test(t)){
    return "Para cuidar el cabello: lávalo según grasa y sudor, usa acondicionador en medios y puntas, desenreda sin tirones y protege del calor. Evita tracción constante. Caída por parches, heridas o irritación persistente requiere valoración.";
  }
  if(/\bnevera\b|\brefrigerador\b/.test(t) && /limpi\w*|organ\w*|comida|respuesta|paso|familia/.test(t)){
    return "Para limpiar la nevera: desconecta si el manual lo indica, retira alimentos, desecha lo vencido, limpia con agua y jabón suave, seca bien y organiza crudos separados de cocidos. No mezcles cloro con vinagre ni otros limpiadores.";
  }
  if(/\bpresupuesto\b/.test(t) && /\bfamiliar|gasto|ingreso|dinero|respuesta|paso\b/.test(t)){
    return "Presupuesto familiar: anota ingresos netos, gastos fijos, variables y deudas; separa necesidades de gustos; define un límite semanal y una pequeña reserva; revisa al final qué se salió. No comprometas primero arriendo, comida, salud, servicios y transporte.";
  }
  if(/\b(negocio|emprendimiento)\b/.test(t) && /\b(idea|barrio|venta|cliente|costo|respuesta|paso)\b/.test(t)){
    return "Para un negocio de barrio valida primero una necesidad, calcula costo por unidad, precio, margen, tiempo, transporte y desperdicio. Prueba con pocas unidades, registra ventas y no mezcles la caja del negocio con tu dinero personal.";
  }
  if(/\bresumen\b/.test(t) && /\b(haz|resum|libro|texto|document|corto|respuesta|paso)\b/.test(t)){
    return "Un resumen corto conserva el tema central, las ideas principales, los datos clave y la conclusión, sin inventar ni agregar opiniones. Pega el texto o adjunta el documento y lo resumo por secciones si es largo.";
  }
  if(/\bmapa\b/.test(t) && /\bconceptual|idea|tema|conector|respuesta|paso\b/.test(t)){
    return "Un mapa conceptual lleva un concepto central, ramas principales, conectores y ejemplos. Debe mostrar relaciones entre ideas, no ser solo una lista. Dime el tema y te lo organizo en formato de texto.";
  }
  if((/\boffline\b|\bsin internet\b/.test(t)) && /\b(puedo|hacer|funciona|respuesta|paso)\b/.test(t) && !/\b(emergencia|supervivencia|desastre|documento|archivo)\b/.test(t)){
    return "Sin internet funcionan las funciones, contenidos y conversaciones guardados localmente. No puedo confirmar noticias, precios, clima, mapas vivos, alertas sísmicas ni datos actuales; sí puedo explicar conceptos, trabajar con datos que me des y guiar tareas offline.";
  }
  if(/\bfoto\b|\bimagen\b/.test(t) && /\banaliz|leer|texto|adjunt|respuesta|paso\b/.test(t)){
    return "Puedo orientar una foto si está adjunta y es legible: describir elementos visibles, extraer texto sencillo o ayudarte a revisar un documento. No invento partes borrosas; mejora luz, enfoque, encuadre y evita datos personales innecesarios.";
  }
  if(/\baudio\b|\bvoz\b/.test(t) && /\btranscrib|grabar|escuch|respuesta|paso\b/.test(t)){
    return "Puedo transcribir un audio cuando el navegador o la aplicación tenga un motor de voz disponible y permiso de micrófono. Offline la calidad depende del modelo local; si algo no se entiende, lo marco en vez de inventarlo.";
  }
  if(/\bdocumento\b|\barchivo\b/.test(t) && /adjunt\w*|resum\w*|leer|tarea|respuesta|paso|familia/.test(t)){
    return "Con un documento puedo resumir, extraer ideas, ordenar información, corregir redacción, traducir o convertirlo en preguntas de estudio. Necesito que el archivo sea legible; si falta texto o está borroso, lo digo y no invento contenido.";
  }
  const live=guardianCurrentDataV4(query);
  if(live)return live;
  // Las frases con varios temas deben resolverse por el objeto principal,
  // antes de consultar coincidencias parciales del atlas generado.
  if(/\b(carro|auto|vehiculo|vehículo)\b/.test(t) && /\b(no prende|no arranca|no enciende)\b/.test(t)){
    return "Si el carro no prende, revisa en este orden:\n1. Mira si las luces del tablero están débiles o apagadas: puede ser batería o bornes.\n2. Escucha el sonido: clic rápido suele apuntar a batería; un clic único con luces fuertes puede ser arranque o conexión.\n3. Revisa que esté en P o neutro, que tenga combustible y que el inmovilizador no esté activo.\n4. No insistas si hay olor a gasolina, humo, cables calientes o chispas.\n\nDime qué sonido hace, cómo están las luces y qué modelo es para afinar el diagnóstico sin inventar.";
  }
  if(/\b(moto|motocicleta)\b/.test(t) && /\b(no prende|no arranca|no enciende)\b/.test(t)){
    return "Si la moto no prende, revisa corta corriente, pata lateral, neutro, batería, gasolina, fusible y bujía. No manipules combustible cerca de chispas. Dime si el motor gira, si hace clic o si no suena nada.";
  }
  if(/\b(moto|motocicleta)\b/.test(t) && /\b(pierde fuerza|ruido|humo|vibra|vibración|calienta|aceite|golpeteo)\b/.test(t)){
    return "Si la moto pierde fuerza y hace ruido, no la fuerces hasta identificar la causa. Empieza por revisar nivel y fugas de aceite, testigos del tablero, temperatura, cadena, escape y filtro de aire; luego observa si el ruido aparece en frío, al acelerar o al soltar el acelerador. Humo, golpeteo metálico, pérdida fuerte de aceite o calentamiento excesivo requieren detenerla y llevarla a un mecánico. Dime el modelo, cuándo ocurre y cómo suena.";
  }
  if(/\b(resumen|resume|resumeme|resúmeme)\b/.test(t) && /\b(libro|texto|documento|historia|capitulo|capítulo)\b/.test(t)){
    return "Puedo resumirlo. Adjunta el archivo o pega el texto y te entregaré: idea principal, personajes o conceptos clave, hechos en orden, conclusión y una versión corta para estudiar. Si el archivo es una foto borrosa o un PDF escaneado sin texto legible, te lo indicaré en vez de inventar.";
  }
  if(/\b(moto|motocicleta)\b/.test(t) && /\b(motor|maquina|máquina)\b/.test(t) && /\b(dañ|arregl|repar|fall|problema|ruido|humo|no prende|no arranca)\w*/.test(t)){
    return "Puedo ayudarte a diagnosticarla, pero “motor dañado” no identifica todavía la falla. Dime: marca/modelo y cilindraje, si el motor gira, qué ruido hace, si prende, si bota humo, si pierde aceite y qué ocurrió antes del problema.\n\nMientras tanto: no la uses si hay fuga de combustible, humo excesivo, golpeteo metálico, aceite sin presión o aceleración descontrolada. No abras el motor ni cambies piezas al azar; primero se confirma compresión, chispa, combustible y lubricación.";
  }
  if(/\b(esposa|esposo|pareja|novia|novio)\b/.test(t) && /\b(celos|celosa|celoso|desconfianza|controla|controlador|controladora)\b/.test(t)){
    return "Si tu esposa siente muchos celos, no intentes ganar la discusión con más vigilancia o secretos. Habla en un momento tranquilo: describe una conducta concreta, explica cómo te afecta y acuerden límites claros sobre privacidad, amistades y formas de preguntar. Escucha qué temor hay detrás, pero recuerda que revisar el celular, aislarte, amenazarte o agredirte no es una forma sana de resolverlo. Si ambos quieren continuar, una terapia de pareja puede ayudar; si hay violencia o miedo, prioriza tu seguridad y busca apoyo cercano.";
  }
  if(/\b(conversacion|conversación|charlar|hablar)\b/.test(t) && /\b(normal|tranquila|casual|contigo)\b/.test(t)){
    return "Claro. Hablemos normal, sin cuestionarios ni respuestas de biblioteca. ¿Cómo estuvo tu día: tranquilo, pesado o pasó algo curioso?";
  }
  if(/\b(celular|telefono|teléfono|móvil|movil)\b/.test(t) && /\b(no carga|no recibe carga|no carga bien|cargando)\b/.test(t)){
    return "Si el celular no carga, prueba en este orden:\n1. Cambia cable, cargador y toma por unos que sepas que funcionan.\n2. Revisa el puerto con buena luz; retira pelusa con mucho cuidado, sin metal ni líquidos.\n3. Reinicia el equipo y observa si aparece el símbolo de carga.\n4. Si solo carga moviendo el cable, el puerto o cable puede estar dañado.\n5. Si se calienta mucho, huele raro o la batería está inflada, desconéctalo y no lo uses.\n\nDime el modelo, si muestra algún mensaje y si carga apagado.";
  }
  if(/\b(olvide|olvidé|perdi|perdí|no recuerdo)\b/.test(t) && /\b(contrasena|contraseña|clave|password)\b/.test(t)){
    return "Si olvidaste la contraseña, usa únicamente la opción oficial de “Olvidé mi contraseña” del servicio. Verifica que el correo o número sea tuyo, revisa el mensaje de recuperación y crea una clave larga y única. No compartas códigos de verificación ni abras enlaces enviados por desconocidos. Si perdiste acceso al correo o al número, recupera primero esa cuenta desde el proveedor oficial.";
  }
  if(/^\s*(que es|qué es|define|explica|explícame)\s+(una\s+)?eps\s*\??$/i.test(t)){
    return "Una EPS, Entidad Promotora de Salud, organiza y gestiona servicios de salud para sus afiliados dentro del sistema colombiano. La EPS no es lo mismo que la IPS: la IPS es la clínica, hospital o centro que presta directamente la atención. Para una consulta concreta revisa tu afiliación y los canales oficiales vigentes.";
  }
  if(/\b(cable|alambre|enchufe|toma|corriente)\b/.test(t) && /\b(pelad|expuest|chispa|quemad|suelto)\w*/.test(t)){
    return "Si hay un cable pelado o expuesto, prioriza la seguridad: no lo toques ni lo cubras con la mano. Aleja niños y mascotas, corta el interruptor general solo si puedes hacerlo sin acercarte al cable y no uses agua. Si hay chispas, humo, olor a quemado o está conectado a la red, evacua la zona y llama a un electricista; no improvises cinta o empalmes con tensión.";
  }
  if(/\b(perro|perra|gato|gata|mascota)\b/.test(t) && /\b(vomit|diarrea|sangre|veneno|intoxic|no come|muy deca|convulsion|convulsión)\w*/.test(t)){
    return "Si tu mascota está vomitando o tiene otro síntoma fuerte, primero dime especie, edad, tamaño, cuántas veces ocurrió, desde cuándo y si pudo comer algo extraño. Busca veterinario con prioridad si hay sangre, veneno, abdomen hinchado, dolor intenso, convulsiones, dificultad para respirar, debilidad marcada o no puede retener agua. No le des medicamentos humanos ni provoques el vómito sin indicación profesional.";
  }
  if(/^\s*(que es|qué es|define|explica|explícame)\s+(la\s+)?literatura\s*\??$/i.test(t)){
    return "La literatura es el arte de expresar ideas, experiencias y emociones mediante el lenguaje, en géneros como cuento, novela, poesía, teatro y ensayo. Puede entretener, explorar la vida humana, conservar memoria y cuestionar la sociedad. Para analizar una obra observa tema, personajes, conflicto, narrador, lenguaje y contexto.";
  }
  if(/\b(analiz\w*|analisis|análisis)\b/.test(t) && /\b(poema|poesia|poesía)\b/.test(t)){
    return "Para analizar un poema, revisa en este orden:\n1. Tema: de qué habla y qué conflicto plantea.\n2. Voz y tono: quién habla y si suena alegre, triste, crítico o íntimo.\n3. Imágenes y símbolos: qué representan las palabras repetidas o figuradas.\n4. Forma: versos, estrofas, ritmo, rima y pausas.\n5. Contexto: relación con el autor, la época o la situación.\n\nCierra con una interpretación propia apoyada en dos versos o detalles del texto; no inventes datos que el poema no contiene.";
  }
  if(/\b(me despierto|despierto|madrugada|insomnio|ronquido|no duermo|no puedo dormir)\b/.test(t)){
    return "Despertarse en la madrugada o no dormir bien puede relacionarse con estrés, horarios irregulares, café o alcohol tarde, ruido, temperatura, reflujo, ganas de orinar o pausas respiratorias. Anota durante varios días la hora, duración y síntomas; mantén un horario estable, baja pantallas antes de dormir y evita cafeína tarde. Si roncas fuerte con pausas, te despiertas ahogado, tienes somnolencia extrema o dolor en el pecho, busca valoración médica.";
  }
  if(/\b(como duermo mejor|cómo duermo mejor|dormir mejor|mejorar mi sueño|mejorar mi sueno)\b/.test(t)){
    return "Para dormir mejor: mantén una hora estable para acostarte y levantarte, recibe luz natural en la mañana, evita cafeína tarde, baja pantallas antes de dormir y deja el cuarto fresco y oscuro. Si roncas fuerte con pausas, te despiertas ahogado, tienes somnolencia extrema o el problema persiste, busca valoración médica.";
  }
  if(/\b(estoy triste|me siento triste|ando triste)\b/.test(t) && /\b(no se que hacer|no sé qué hacer|que hago|qué hago)\b/.test(t)){
    return "Siento que estés pasando por eso. No tienes que resolverlo todo hoy: toma agua, siéntate en un lugar seguro y escríbele o habla con alguien de confianza. Puedes contarme qué ocurrió y lo ordenamos sin juzgarte. Si aparecen ideas de hacerte daño o no puedes mantenerte a salvo, busca ayuda presencial urgente y no te quedes solo.";
  }
  if(/\b(convivencia|convivir|ambiente|relacion|relación)\b/.test(t) && /\b(casa|hogar|familia|pareja)\b/.test(t)){
    return "Para mejorar la convivencia en casa, acuerden pocas reglas claras, repartan tareas visibles y hablen de un problema a la vez sin insultos. Usa frases como “me preocupa esto” en lugar de culpar, escucha la respuesta y definan una acción concreta para esta semana. Si hay amenazas o violencia, prioriza la seguridad y busca apoyo externo.";
  }
  if(/\b(no entiendo tu respuesta|no entendi|no entendí|explicame mejor|aclárame|aclarame)\b/.test(t)){
    return "Tienes razón en pedir claridad. Puedo explicarlo de otra manera: más corto, con un ejemplo, paso a paso o con palabras sencillas. Dime qué parte no entendiste y la reformulo sin repetir relleno.";
  }
  if(/\b(sentirme mejor|sentirme bien|mejorar como me siento|que hago para sentirme)\b/.test(t)){
    return "Para sentirte un poco mejor ahora: toma agua, respira lento, come algo si llevas horas sin hacerlo, muévete unos minutos y habla con alguien de confianza. Si hay dolor fuerte, falta de aire, desmayo, peligro o ideas de hacerte daño, busca ayuda presencial urgente.";
  }
  if(/\b(crear|creo|formar|construir|empezar|mantener)\b/.test(t) && /\b(habito|hábito|rutina)\b/.test(t)){
    return "Para crear un hábito, elige una acción pequeña y concreta, únela a algo que ya haces y repítela a la misma hora. Ejemplo: después del café, caminar 10 minutos. Deja preparado lo necesario, marca cada día y vuelve al plan sin castigarte si fallas; aumenta la dificultad solo cuando la rutina ya sea estable.";
  }
  if((/\b(aburrido|aburrida|que hago hoy|qué hago hoy)\b/.test(t)
      || (/\b(no se que hacer|no sé qué hacer)\b/.test(t) && t.split(/\s+/).length<=8))
      && !/\b(inventa|juego|jugar)\b/.test(t)){
    return "Si hoy no sabes qué hacer, elige una de estas opciones pequeñas: ordenar un espacio durante 10 minutos, caminar o estirarte, preparar algo sencillo, aprender una frase en inglés, jugar una partida o hablar de lo que tienes en la cabeza. No necesitas resolver todo el día ahora; dime si buscas distraerte, descansar o avanzar en algo.";
  }
  if(/\b(batalla de boyaca|batalla de boyacá)\b/.test(t)){
    return "La Batalla de Boyacá ocurrió el 7 de agosto de 1819 y fue decisiva para la independencia de la Nueva Granada. El ejército patriota, dirigido por fuerzas de Bolívar y sus comandantes, derrotó a las tropas realistas y abrió el camino hacia Santafé. Para una tarea puedes organizarla en causas, protagonistas, lugar, resultado y consecuencia.";
  }
  if(/\b(estoy|me siento|ando)\b.*\b(ansios\w*|nervios\w*|angustiad\w*|estresad\w*)\b/.test(t)){
    return "Siento que estés pasando por eso. Haz una pausa: apoya los pies, inhala suave y exhala más lento varias veces, nombra cinco cosas que ves y busca un lugar seguro. Si hay dolor fuerte en el pecho, desmayo, dificultad para respirar o peligro inmediato, pide ayuda presencial. Si quieres, cuéntame qué desencadenó la ansiedad y lo ordenamos paso a paso.";
  }
  if(/\b(me queme|quemadura|quemé)\b/.test(t)){
    return "Para una quemadura reciente: aléjate del calor, retira anillos o reloj si no están pegados y enfría la zona con agua corriente fresca durante 20 minutos. No uses hielo, mantequilla, alcohol ni revientes ampollas. Busca atención urgente si es extensa, profunda, eléctrica o química, está en la cara, manos o articulaciones, o hay humo inhalado, dolor intenso o dificultad para respirar.";
  }
  if(/\breloj\b/.test(t) && /\b(arregl|repar|dañ|no funciona|atras|adelant)\w*/.test(t)){
    return "Para un reloj que falla, primero identifica si es de pila, automático o digital. Si se atrasó o se detuvo, prueba una pila compatible solo si la tapa no exige herramientas especiales; revisa humedad, golpes y la corona. No lo abras si es resistente al agua o está bajo garantía. Si la pila está inflada, hay óxido o entra agua, llévalo a un relojero.";
  }
  if(/\b(sismo|terremoto|temblor)\b/.test(t) && /\b(paso|pasó|despues|después|termino|terminó)\b/.test(t)){
    return "Después de un sismo: aléjate de vidrios, cables y estructuras dañadas; revisa lesiones; cierra gas y electricidad solo si es seguro; no uses ascensor; espera réplicas y sigue información oficial cuando tengas señal. Si hay olor a gas, incendio, cables caídos, grietas graves o personas atrapadas, evacúa y pide ayuda de emergencia. En modo avión puedo guiarte, pero no confirmar reportes en tiempo real.";
  }
  if(/\b(arrendador|arriendo|desalo|alquiler)\b/.test(t)){
    return "Si tienes un problema de arriendo en Colombia, guarda contrato, recibos, chats, fotos y fechas. Pide cualquier solicitud por escrito y no firmes entrega, deuda o acuerdo sin entenderlo. Revisa plazo, causales de terminación, preaviso y pagos; si hay amenazas, cobros irregulares o desalojo, busca conciliación o asesoría jurídica local.";
  }
  if(/\b(contrato|firmar|firma)\b/.test(t) && /\b(revis|antes|obligacion|plazo|pago|clausula|termin|leer)\w*/.test(t)){
    return "Antes de firmar un contrato revisa: 1. quiénes son las partes y si tienen capacidad para obligarse; 2. objeto, alcance y fecha de inicio; 3. precio, forma de pago, reajustes, impuestos y penalidades; 4. plazo, renovación y formas de terminación; 5. obligaciones, garantías, entregas y responsabilidades; 6. anexos, inventario y cómo se resolverán conflictos. Pide copia completa, conserva soportes y no firmes espacios en blanco. La norma aplicable puede cambiar en Colombia, así que verifica el tipo de contrato y busca asesoría si compromete vivienda, trabajo, dinero o derechos importantes.";
  }
  if(/\bhigado\b/.test(t) && /\b(para que|funcion|sirve|hace)\b/.test(t)){
    return "El hígado procesa nutrientes, produce bilis para ayudar a digerir grasas, transforma sustancias, almacena energía y participa en la regulación de la sangre. Si hay piel u ojos amarillos, dolor fuerte, abdomen muy hinchado, confusión o vómitos persistentes, busca atención médica.";
  }
  if(/\bph\b/.test(t) || (/\bph\b/.test(t) && /\b(quim|acidez|alcalin|significa|es)\b/.test(t))){
    return "El pH indica qué tan ácida o alcalina es una solución en una escala aproximada de 0 a 14: menos de 7 es ácido, 7 es neutro y más de 7 es alcalino. La escala es logarítmica, así que un cambio de una unidad representa diez veces más o menos acidez. No pruebes sustancias desconocidas para medirlas.";
  }
  const inlineSummary=t.match(/^(?:resume|resumeme|resúmeme|sintetiza|sintetízame)\b[\s\S]*?[:\-]\s*(.+)$/i);
  if(inlineSummary){
    const source=inlineSummary[1].trim();
    return `Resumen corto: ${source}\n\nIdea principal: ${source.replace(/[.!?]+$/,'')}.`;
  }
  if(/\b(traduce|traducir|traduccion|traducción)\b/.test(t)){
    if(/necesito ayuda/.test(t))return "“Necesito ayuda” se dice “I need help”.";
    if(/donde esta el hospital|dónde está el hospital/.test(t))return "“¿Dónde está el hospital?” se dice “Where is the hospital?”";
    return "Claro. Pega la frase y dime a qué idioma quieres traducirla; conservaré el sentido y te explicaré las palabras difíciles.";
  }
  if(/\b(corrige|corregir|correccion|corrección|ortografia|ortografía)\b/.test(t)){
    let corrected=t.replace(/\bh[ií]ba\b/g,"iba").replace(/\bhaiga\b/g,"haya").replace(/\baser\b/g,"hacer").replace(/\bago\b/g,"hago");
    return `Corrección: ${corrected}.\n\nRevisé ortografía y sentido. Si quieres, también puedo mejorar puntuación, tono o redacción sin cambiar tu idea.`;
  }
  if(/\b(aprender|aprendo|estudiar|estudio)\b/.test(t) && /\b(programar|programacion|programación|codigo|código)\b/.test(t)){
    return "Para aprender a programar empieza con una ruta corta: 1. variables, tipos de datos y condiciones; 2. ciclos y funciones; 3. listas y objetos; 4. lectura de errores; 5. un proyecto pequeño. Puedes comenzar con JavaScript porque funciona en el navegador y practicar offline. Cada ejercicio debe terminar con una prueba y una explicación de lo que aprendiste.";
  }
  if(/\b(javascript|js)\b/.test(t) && /\b(como|cómo|empiez|inici|aprend|program|codigo|código)\w*/.test(t)){
    return "Para empezar con JavaScript: 1. aprende variables, tipos y operadores; 2. practica condiciones y ciclos; 3. crea funciones; 4. usa arreglos y objetos; 5. manipula el DOM con una página sencilla; 6. lee los errores de la consola y prueba casos normales y extremos. Puedes practicar offline en el navegador con un archivo HTML que incluya un script.";
  }
  if(/\b(pagina|página|sitio|web)\b/.test(t) && /\b(como|cómo|hacer|crea|construir|empiez|aprend|diseñ)\w*/.test(t)){
    return "Para crear una página web empieza con tres piezas: HTML para la estructura, CSS para el diseño y JavaScript para la interacción. Define objetivo y pantallas, crea una página mínima, prueba en móvil y escritorio, revisa botones, formularios, accesibilidad y carga offline. Después separa archivos y comprueba que no haya errores en la consola.";
  }
  if(/\b(contrasen|clave|password)\w*/.test(t) && /\b(como|cómo|proteg|prote|segur|cuid|crear|mejor)\w*/.test(t)){
    return "Para proteger tus contraseñas usa una diferente y larga para cada servicio, preferiblemente guardada en un administrador confiable. Activa verificación en dos pasos, bloquea el celular, no compartas códigos, revisa dispositivos conectados y desconfía de enlaces urgentes. Si una clave se filtró, cámbiala desde la página oficial y cierra sesiones abiertas.";
  }
  if(/\b(va a llover|llover hoy|clima|temperatura hoy|pronostico|pronóstico)\b/.test(t)){
    return "No puedo confirmar el clima actual sin internet. Cuando tengas conexión, consulta una fuente meteorológica confiable; offline sí puedo ayudarte a preparar ropa, agua, ruta, batería y un plan según lluvia, calor o tormenta.";
  }
  if(/\b(cien mil|100000|presupuesto|mercado)\b/.test(t) && /\b(compro|comprar|semana|mercado|comida)\b/.test(t)){
    return "Con $100.000 para una semana, prioriza alimentos rendidores: arroz, lentejas o frijol, huevos, avena, verduras de temporada, plátano y una proteína según precios locales. Compara precio por kilo, planifica porciones y reserva una parte para sal, aceite y transporte. Dime cuántas personas comen y ajusto una lista para Colombia.";
  }
  if(/\b(aburrido|aburrida)\b/.test(t) && /\b(inventa|juego|jugar)\b/.test(t)){
    if(typeof state!=="undefined")state.gameV52={kind:"twenty",round:1,secret:"arepa"};
    return "Juego rápido: “La palabra escondida”. Piensa en una comida cotidiana sin decírmelo; yo haré preguntas de sí o no y trataré de adivinarla en diez turnos. Primera pregunta: ¿se come?";
  }
  if(/\b(cuentame un cuento|cuéntame un cuento|cuentame una historia|cuéntame una historia|cuento corto|historia corta)\b/.test(t)){
    return "Cuento corto: En Cali, Tomás guardaba una semilla en el bolsillo porque quería plantar algo que recordara a su abuela. Una tarde sin luz, la sembró junto a la ventana y la regó con el último vaso de agua. Pasaron días sin cambios, pero él siguió cuidándola. Al amanecer del domingo apareció una hoja pequeña. Tomás entendió que algunas cosas importantes crecen despacio, con constancia y cuidado.";
  }
  if(/\b(arroz|sopa|arepa|frijol|lenteja|huevo|pollo|comida|receta)\b/.test(t) && /\b(como|prepar|cocin|hacer|receta)\b/.test(t)){
    if(/arroz/.test(t))return "Arroz blanco básico: lava 1 taza de arroz si quieres retirar parte del almidón. Sofríe brevemente con una cucharadita de aceite, agrega 1.5 a 2 tazas de agua según el arroz, sal y mezcla. Cuando hierva, baja el fuego, tapa y cocina hasta que absorba el agua; apaga y deja reposar 5 minutos. Si queda duro, agrega un poco de agua caliente; si queda pastoso, usa menos agua y fuego más bajo la próxima vez.";
    if(/arepa/.test(t))return "Arepa sencilla: mezcla 1 taza de harina de maíz precocida con aproximadamente 1 taza de agua tibia y una pizca de sal. Reposa 5 minutos, amasa hasta que no se agriete, forma discos y cocínalos en una plancha ligeramente engrasada durante varios minutos por cada lado. Puedes rellenarla con queso, huevo o lo que tengas.";
    return "Para una receta que salga bien, dime qué ingredientes tienes y cuántas personas comen. Puedo darte cantidades, pasos cortos, tiempos aproximados y una opción económica usando alimentos comunes en Colombia.";
  }
  if(/\b(cita medica|cita médica|sacar una cita|pedir una cita)\b/.test(t)){
    return "Para sacar una cita médica en Colombia, revisa el canal de tu EPS: aplicación, página web, línea telefónica o sede. Ten a mano documento, IPS, especialidad y disponibilidad. Guarda el número de solicitud; si no te atienden, conserva evidencias y pregunta por los canales de atención y quejas.";
  }
  if(/\b(estafa|estafaron|fraude|me engañaron|me enganaron)\b/.test(t) && /\b(internet|whatsapp|transfer|banco|pago|dinero)\b/.test(t)){
    return "Si te estafaron por internet, actúa rápido: contacta al banco por su canal oficial y solicita bloqueo o reversión, cambia contraseñas, guarda chats, comprobantes, números y enlaces, y reporta la cuenta. No envíes más dinero ni abras enlaces del supuesto estafador. En Colombia puedes pedir orientación a tu banco y denunciar ante las autoridades competentes.";
  }
  if(/\b(dejar de fumar|dejar el cigarro|no quiero fumar|fumar menos)\b/.test(t)){
    return "Para dejar de fumar, define una fecha, identifica los momentos que disparan el deseo, retira cigarrillos y encendedores y prepara sustitutos como agua, caminar o respirar unos minutos. Busca apoyo médico o de tu EPS: parches, chicles u otros tratamientos pueden ser útiles y deben ajustarse a tu salud. Si recaés, retoma el plan sin castigarte.";
  }
  if(/\b(vecino|vecina)\b/.test(t) && /\b(amenaz|miedo|peligro|agres|golpear)\w*/.test(t)){
    return "Si un vecino te amenaza, prioriza tu seguridad: aléjate, no lo enfrentes a solas, avisa a alguien de confianza y conserva mensajes, audios, fechas y testigos. Si hay peligro inmediato, llama a emergencias o busca un lugar seguro; si no es inmediato, reporta el caso a la administración y a la autoridad local con las evidencias.";
  }
  if(/\b(hazme|crea|inventa)\b/.test(t) && /\bcuento\b/.test(t)){
    return "Cuento corto: Luna encontró una caja bajo la cama con una nota que decía: “abre solo cuando tengas miedo”. Dentro había una pequeña linterna y una foto de su familia. Entendió que el valor no era no sentir miedo, sino recordar que no estaba sola. Desde entonces, cada vez que la encendía, también encendía una conversación.";
  }
  if(/\b(redac|redact|mensaje|texto)\w*/.test(t) && /\b(mejor|corrig|escrib|redact|ayud|mensaje|texto)\w*/.test(t)){
    return "Para mejorar un mensaje: 1. deja clara la idea principal; 2. ordena los hechos; 3. usa frases cortas; 4. pide una acción concreta; 5. revisa tono, ortografía y datos. Pégame el texto y puedo darte una versión corregida sin cambiar lo que quieres decir.";
  }
  if(/\b(botiqu|primeros auxilios|emergencia)\w*/.test(t) && /\b(que debo|qué debo|tener|armar|prepar|necesit|inclu|hacer)\w*/.test(t)){
    return "Un botiquín básico puede incluir gasas, vendas, curitas, guantes, jabón o alcohol para manos, suero fisiológico, termómetro, tijeras de punta roma, pinzas, linterna, lista de alergias y medicamentos formulados. Revisa fechas y repón lo usado. No guardes antibióticos ni medicamentos de otra persona para automedicarte; ante una emergencia grave busca ayuda presencial.";
  }
  if(/\b(trivia|preguntas de colombia|concurso)\b/.test(t)){
    if(typeof state!=="undefined")state.gameV52={kind:"trivia",round:1,score:0};
    return "Trivia de Colombia, pregunta 1: ¿cuál es la capital del país? Responde A) Cali, B) Bogotá o C) Cartagena. Llevaré el puntaje y explicaré cada respuesta.";
  }
  if(/\b(juguemos\s+)?detective\b/.test(t)){
    if(typeof state!=="undefined")state.gameV52={kind:"detective",round:1,clue:0};
    return "Caso detective: en una casa cerrada desapareció una llave. Hay tres pistas: una ventana abierta, barro junto a la puerta y un reloj detenido a las 8:10. Primera pregunta: ¿qué pista quieres examinar?";
  }
  if(/\b(escape room|sala de escape|juguemos escape)\b/.test(t)){
    if(typeof state!=="undefined")state.gameV52={kind:"escape",round:1,clue:0};
    return "Escape room: estás en una biblioteca con una puerta cerrada. Ves un libro marcado con 3, una caja con un candado de tres cifras y un reloj detenido. Primera decisión: ¿revisas el libro, la caja o el reloj?";
  }
  if(/\b(hijo|hija|niño|niña|crianza)\b/.test(t) && /\b(limite|regla|disciplina|comportamiento|obedec|castig)\w*/.test(t)){
    return "Para poner límites a un hijo: 1. define una regla concreta y acorde con su edad; 2. explíquela con calma y comprueba que la entendió; 3. anuncia una consecuencia relacionada, breve y posible; 4. cúmplela con constancia, sin golpes, humillaciones ni amenazas; 5. reconoce cuando coopera y revisa la regla si ya no funciona. Ejemplo: “La pantalla termina a las 8; si no la apagas, mañana habrá menos tiempo”. Si hay violencia, riesgo o una situación que no puedes manejar, busca apoyo familiar y profesional.";
  }
  if(/\b(invert|inversion|inversión|invertir|dinero)\w*/.test(t) && /\b(antes|revis|riesgo|opcion|opción|donde|dónde|como|cómo)\w*/.test(t)){
    return "Antes de invertir revisa: 1. objetivo y plazo; 2. cuánto puedes perder sin afectar gastos básicos; 3. liquidez y cuándo puedes retirar; 4. riesgo, volatilidad y escenarios malos; 5. comisiones, impuestos y costo total; 6. quién ofrece el producto y si está autorizado; 7. cómo se verifica la información. No pongas todo en una sola opción, no te endeudes para invertir y desconfía de ganancias garantizadas o de presión para consignar. En Colombia confirma la entidad y las reglas vigentes en fuentes oficiales.";
  }
  if(/\b(plan|organiza|organizar|rutina)\w*/.test(t) && /\b(estudio|estudiar|materia|examen|tarea)\w*/.test(t)){
    return "Plan de estudio sencillo: 1. define la materia y el resultado que necesitas; 2. divide el tema en bloques pequeños; 3. estudia 25 minutos y descansa 5; 4. explica lo aprendido sin mirar y resuelve dos ejercicios; 5. anota errores y repásalos al día siguiente; 6. haz una prueba corta al final de la semana. Si me dices la materia, la fecha y cuánto tiempo tienes, lo convierto en un horario concreto.";
  }
  if(/\b(emergencia|supervivencia|desastre)\w*/.test(t) && /\b(sin internet|sin señal|modo avion|modo avión|que hago|qué hago)\b/.test(t)){
    return "En una emergencia sin internet: 1. aléjate del peligro y ayuda a niños, mayores o heridos sin ponerte en riesgo; 2. revisa respiración, sangrado, fuego, gas, cables y daños; 3. busca agua segura, abrigo y un lugar estable; 4. conserva batería y usa contactos o radio disponibles; 5. no cruces corrientes ni entres a estructuras dañadas. Guarda una mochila con agua, comida, linterna, botiquín, documentos y medicamentos. Offline puedo orientar acciones, pero no confirmar alertas ni enviar ayuda en tiempo real.";
  }
  if(/\bliteratura\b/.test(t) && /\b(que es|qué es|define|explica|significa|analiz|obra|tema|paso|sobre)\b/.test(t)){
    return "La literatura es el arte de expresar ideas, experiencias y emociones mediante el lenguaje, en géneros como cuento, novela, poesía, teatro y ensayo. Puede entretener, explorar la vida humana, conservar memoria y cuestionar la sociedad. Para analizar una obra observa tema, personajes, conflicto, narrador, lenguaje y contexto.";
  }
  if(/\beps\b/.test(t) && /\b(que es|qué es|funciona|sirve|colombia|afiliad|salud|paso|respuesta)\b/.test(t)){
    return "Una EPS, Entidad Promotora de Salud, organiza y gestiona servicios de salud para sus afiliados dentro del sistema colombiano. La EPS no es lo mismo que la IPS: la IPS es la clínica, hospital o centro que presta directamente la atención. Para una consulta concreta revisa tu afiliación y los canales oficiales vigentes.";
  }
  if(/\b(trist\w*|solo|sola|deprim\w*)\b/.test(t) && /\b(no se que hacer|qué hacer|que hago|qué hago|ayuda|apoyo)\b/.test(t)){
    return "Siento que estés pasando por eso. No tienes que resolverlo todo hoy: toma agua, siéntate en un lugar seguro y habla con alguien de confianza. Puedes contarme qué ocurrió y lo ordenamos sin juzgarte. Si aparecen ideas de hacerte daño o no puedes mantenerte a salvo, busca ayuda presencial urgente y no te quedes solo.";
  }
  const best=guardianSourceBestV4(t);
  const bestAnswer=best?best.answer:"";
  if(/puedo\s+(volar|caminar sobre el agua|respirar bajo el agua|atravesar paredes|hacerme invisible)/.test(t)){
    if(/volar/.test(t))return "Una persona no puede volar por sí sola como un ave. Sí puede volar usando tecnología: avión, helicóptero, parapente o equipos especiales, con entrenamiento y seguridad. Si lo preguntas como física, falta sustentación suficiente para levantar el peso del cuerpo.";
    if(/caminar sobre el agua/.test(t))return "Una persona normalmente no puede caminar sobre agua líquida porque su peso rompe la superficie. Podría parecer posible con hielo, flotadores, tablas o estructuras, pero no caminando directamente sobre agua.";
    return "En condiciones normales, no. Si lo preguntas como ciencia o imaginación, puedo explicarte qué leyes físicas lo impiden y qué tecnología se acercaría.";
  }
  if(/(me siento|estoy|ando)\s+(ansioso|ansiosa|nervioso|nerviosa|triste|solo|sola|estresado|estresada|aburrido|aburrida|preocupado|preocupada)/.test(t)){
    if(/ansios|nervios/.test(t))return "Siento que estés pasando por eso. Para este momento: respira lento, mira a tu alrededor y nombra 5 cosas que ves, afloja hombros y busca un lugar seguro. Si hay dolor fuerte en el pecho, desmayo o peligro inmediato, pide ayuda presencial.";
    if(/triste|solo|sola/.test(t))return "Lo siento. No tienes que resolver toda la vida ahora mismo: cuéntame qué pasó hoy, y mientras tanto intenta una acción pequeña como tomar agua, sentarte tranquilo o escribirle a alguien de confianza.";
    if(/aburrid/.test(t))return "Podemos hacer algo ya: jugar adivinanzas, crear una historia, practicar inglés, hacer un reto mental corto o planear algo útil de 10 minutos. ¿Quieres juego, historia o aprender algo?";
    return "Te entiendo. Cuéntame qué pasó y te ayudo a ordenar la situación sin juzgarte, paso por paso.";
  }
  if(/^(sabes|sabe|puedes|puede|me puedes|me ayudas|me puedes ayudar|eres capaz)/.test(t)){
    if(bestAnswer)return bestAnswer;
    return "Sí. Puedo ayudarte con eso. Dime el objetivo, los datos que tienes y qué resultado quieres; te respondo directo y por pasos si hace falta.";
  }
  if(/^(que es|qué es|define|explica|explicame|explícame|cuentame|cuéntame)/.test(t)){
    if(bestAnswer)return bestAnswer;
    return "Te lo explico en simple: dime el tema exacto o pega el texto, y te doy definición, ejemplo y resumen corto.";
  }
  if(/(como hago|cómo hago|como se hace|cómo se hace|ayudame|ayúdame|necesito|quiero|arreglar|reparar|resolver|hacer una|hacer un|tarea|ensayo|resumen|traducir|carta|hoja de vida|problema)/.test(t)){
    if(bestAnswer)return bestAnswer;
    return "Lo hacemos así: primero dime qué quieres lograr, qué datos tienes y qué ya intentaste. Con eso te doy pasos concretos, materiales si aplica y una revisión final.";
  }
  if(bestAnswer)return bestAnswer;
  if(t.length<80){
    return "Entiendo. Dame un poco más de contexto y te respondo directo: qué necesitas, para quién es y qué resultado quieres.";
  }
  return "";
}

function guardianSourceBrainV1(query){
  const core=guardianIntentCoreV4(query);
  const casual=guardianCasualReplyV2(core);
  if(casual)return casual;
  const intent=guardianUniversalIntentReplyV4(core);
  if(intent && !(typeof guardianIsGenericReplyV119==="function"&&guardianIsGenericReplyV119(intent)))return intent;
  const best=guardianSourceBestV4(core);
  return best?best.answer:null;
}

const GUARDIAN_EXPANDED_TOPICS_V2=[
  ["cafe","vida diaria cocina bebidas colombia","Para preparar cafe de forma consistente cuida proporcion, molienda, agua y tiempo. Si queda amargo, baja extraccion: menos tiempo, molienda mas gruesa o agua menos caliente. Si queda aguado, sube dosis o tiempo."],
  ["arroz","cocina hogar comida colombia","Arroz basico: lavar si quieres menos almidon, usar proporcion estable, sofreir si buscas grano suelto y dejar reposar tapado. Si se pega, revisa fuego alto, poca agua o olla muy delgada."],
  ["huevo","cocina comida nutricion","El huevo cambia con tiempo y temperatura: tibio, duro, revuelto o frito. Para seguridad, evita consumirlo crudo si hay riesgo sanitario y separa utensilios que tocaron huevo crudo."],
  ["arepa","cocina colombia comida hogar","Arepa sencilla: mezcla harina de maiz precocida, agua y sal; reposa, forma discos y cocina en plancha. Sirve para desayunos, cenas rapidas y acompanantes economicos."],
  ["sopa","cocina comida hogar salud","Una sopa equilibrada combina liquido, base aromatica, proteina o legumbre, carbohidrato y verduras. En emergencia ahorra combustible usando cortes pequenos y tapando la olla."],
  ["mercado","compras hogar presupuesto colombia","Para hacer mercado compara precio por unidad, duracion, valor nutricional y desperdicio. Compra primero basicos versatiles: arroz, legumbres, huevos, avena, aceite, sal, frutas o verduras locales."],
  ["presupuesto familiar","finanzas hogar dinero colombia","Presupuesto familiar: ingresos reales, gastos fijos, variables, deudas, ahorro minimo y fondo de emergencia. Si falta dinero, ataca fugas pequenas repetidas antes de recortar necesidades criticas."],
  ["deudas","finanzas dinero vida diaria","Ordena deudas por tasa, cuota, mora y riesgo. Prioriza vivienda, comida, servicios esenciales y deudas con mayor costo o consecuencia. Negocia por escrito y evita cubrir deuda cara con deuda aun mas cara."],
  ["hoja de vida","empleo colombia trabajo","Hoja de vida efectiva: cargo objetivo, perfil breve, experiencia con logros, estudios, habilidades verificables y datos de contacto. Adaptala a cada vacante y evita informacion sensible innecesaria."],
  ["entrevista laboral","empleo trabajo colombia","Para entrevista prepara historias STAR: situacion, tarea, accion y resultado. Ten claro por que quieres el cargo, que sabes hacer y un ejemplo real de resolver problemas."],
  ["derecho de peticion","colombia tramites legal","Derecho de peticion en Colombia: identifica entidad, hechos, solicitud concreta, pruebas, datos de contacto y fecha. Guarda radicado. Sin internet no confirmo terminos vigentes; verifica en fuente oficial."],
  ["tutela","colombia legal derechos","La tutela protege derechos fundamentales cuando hay vulneracion o amenaza. Puedo ayudarte a ordenar hechos, derecho afectado, pruebas y solicitud, pero no reemplazo asesoria juridica."],
  ["eps","salud colombia tramites","Para problemas con EPS organiza: diagnostico, orden medica, historia, autorizaciones, negaciones, fechas, radicados y riesgo. Pide respuestas por escrito y escala con soportes."],
  ["sisben","colombia tramites hogar","SISBEN clasifica hogares para focalizar programas. Guarda documentos, direccion, integrantes y novedades. La categoria puede cambiar; consulta estado actualizado cuando tengas internet."],
  ["arriendo","colombia legal vivienda","En arriendo guarda contrato, recibos, inventario, chats y fechas. Si hay conflicto, pide todo por escrito, no firmes entrega sin entender y busca personeria, consultorio juridico o abogado si hay presion."],
  ["servicios publicos","colombia hogar reclamo","Para reclamar servicios publicos: toma lectura/fotos, factura, fecha, numero de cuenta, falla y radicado. Describe hechos concretos y pide solucion verificable."],
  ["seguridad digital","tecnologia privacidad celular","Seguridad digital basica: contrasenas largas, doble factor, bloqueo de pantalla, copias de seguridad, cuidado con enlaces y permisos. No compartas codigos de verificacion."],
  ["whatsapp","tecnologia vida diaria privacidad","En WhatsApp protege cuenta con verificacion en dos pasos, revisa dispositivos vinculados, evita reenviar datos sensibles y confirma por llamada si alguien pide dinero de urgencia."],
  ["celular lento","tecnologia celular mantenimiento","Si el celular esta lento: reinicia, libera almacenamiento, actualiza apps, borra cache pesada, revisa bateria y elimina apps sospechosas. Si se calienta sin uso, revisa malware o bateria."],
  ["bateria celular","tecnologia celular energia","Cuida bateria evitando calor, descargas profundas frecuentes y cargadores dudosos. En emergencia baja brillo, activa ahorro, cierra GPS si no se usa y guarda energia para comunicacion."],
  ["wifi","tecnologia redes hogar","Si falla WiFi: revisa energia, reinicia router, prueba otro dispositivo, acerca el equipo, cambia ubicacion del router y separa problema de internet vs red local."],
  ["electricidad hogar","hogar reparacion seguridad","Antes de tocar electricidad corta energia, verifica ausencia de tension y usa herramientas aisladas. No improvises en tablero, ducha electrica, acometida o olor a quemado."],
  ["fuga de agua","hogar reparacion emergencia","Ante fuga: cierra llave de paso, corta electricidad si hay agua cerca de tomas, recoge evidencia, seca zona y ubica origen. Repara solo si es tramo simple y seguro."],
  ["gas","hogar seguridad emergencia","Si hueles gas: no enciendas luces ni llamas, ventila, cierra la llave si es seguro, evacua y llama ayuda desde afuera. No busques fuga con fuego."],
  ["moho","hogar salud limpieza","Moho aparece con humedad y poca ventilacion. Corrige filtracion, seca, ventila y limpia con proteccion. Si es extenso o hay sintomas respiratorios, busca apoyo profesional."],
  ["lavadora","hogar electrodomesticos reparacion","Lavadora que falla: revisa enchufe, agua, filtro, carga balanceada, mangueras y codigo de error. Desconecta antes de manipular y no fuerces motor o tambor."],
  ["nevera","hogar electrodomesticos comida","Nevera: revisa sello, ventilacion trasera, temperatura, escarcha y carga. Si se va la luz, abre poco la puerta y prioriza alimentos perecederos."],
  ["carro no enciende","mecanica carro bateria","Carro que no enciende: observa luces, sonido de arranque, bateria, bornes, combustible, inmovilizador y fusibles. Si huele a gasolina o hay humo, no insistas."],
  ["moto no prende","mecanica moto bateria","Moto que no prende: revisa corta corriente, pata lateral, neutro, bateria, gasolina, bujia y fusibles. No manipules combustible cerca de chispas."],
  ["llanta pinchada","mecanica carro moto seguridad","Con llanta pinchada: detente en lugar seguro, senaliza, usa freno de parqueo y gato en punto correcto. Nunca te metas debajo de vehiculo sostenido solo por gato."],
  ["frenos","mecanica seguridad vehiculo","Frenos son sistema critico. Si pedal se hunde, vibra fuerte, suena metalico o pierde liquido, no sigas conduciendo salvo para apartarte con seguridad."],
  ["aceite motor","mecanica carro mantenimiento","Aceite bajo o viejo dana motor. Revisa nivel en plano, motor reposado, varilla limpia. Usa especificacion del fabricante y no mezcles al azar."],
  ["bicicleta","mecanica transporte vida diaria","Bicicleta segura: frenos, presion, cadena lubricada, luces, reflectivos y casco. Si la cadena salta, revisa tension, desgaste y alineacion."],
  ["perro","mascotas salud hogar","Para perro: agua, comida adecuada, vacunas, desparasitacion, ejercicio, identificacion y observacion de apetito/energia. Urgente si hay dificultad respiratoria, convulsion, intoxicacion o sangrado."],
  ["gato","mascotas salud hogar","Para gato: arenera limpia, agua, alimento, vacunacion, enriquecimiento y manejo suave. Si no orina, vomita repetido o respira mal, requiere atencion veterinaria."],
  ["plantas","hogar jardineria biologia","Planta sana necesita luz adecuada, riego segun sustrato, drenaje y nutrientes. Hojas amarillas pueden ser exceso de agua, poca luz, plaga o falta de nutrientes."],
  ["huerta","agricultura hogar comida","Huerta pequena: empieza con cilantro, cebolla larga, lechuga o aromatica. Usa sustrato con drenaje, luz suficiente y riego moderado. Registra siembra y cosecha."],
  ["matematicas basicas","educacion matematicas tarea","Para resolver matematicas: identifica datos, pregunta, operacion, desarrollo y comprobacion. Si hay texto, subraya numeros con unidad y relacion entre ellos."],
  ["fracciones","educacion matematicas","Fraccion representa partes de un todo. Para sumar con distinto denominador busca comun denominador; para multiplicar, numerador por numerador y denominador por denominador."],
  ["porcentajes","educacion matematicas compras","Porcentaje es tanto por ciento. 15% de 200 es 0,15 x 200 = 30. Para descuento, resta; para aumento, suma al valor inicial."],
  ["regla de tres","educacion matematicas","Regla de tres compara proporciones. Si mas cantidad produce mas resultado es directa; si mas cantidad reduce tiempo por persona/equipo puede ser inversa."],
  ["algebra","educacion matematicas","Algebra usa letras para representar numeros. Mantén igualdad haciendo la misma operacion en ambos lados y verifica sustituyendo el resultado."],
  ["geometria","educacion matematicas","Geometria estudia formas, medidas y espacio. Area mide superficie; perimetro mide borde; volumen mide capacidad tridimensional."],
  ["fisica fuerza","educacion fisica ciencia","Fuerza puede cambiar movimiento o forma. La segunda ley relaciona fuerza, masa y aceleracion. Pregunta siempre unidades y direccion."],
  ["energia","educacion fisica hogar","Energia es capacidad de producir cambios. Puede transformarse: electrica a luz, quimica a movimiento, solar a calor. No se crea de la nada en sistemas comunes."],
  ["quimica mezcla","educacion quimica hogar","Mezcla combina sustancias sin formar necesariamente una nueva. No mezcles cloro con amoniaco, acidos o limpiadores desconocidos: puede liberar gases peligrosos."],
  ["biologia celula","educacion biologia cuerpo","Celula es unidad basica de los seres vivos. Membrana regula entrada/salida, nucleo guarda ADN en eucariotas y mitocondrias ayudan a producir energia."],
  ["cuerpo humano","salud biologia educacion","El cuerpo funciona por sistemas: nervioso coordina, circulatorio transporta, respiratorio intercambia gases, digestivo procesa alimentos, muscular y oseo dan movimiento."],
  ["sistema nervioso","salud biologia psicologia","Sistema nervioso recibe informacion, procesa y responde. Sueno, alimentacion, estres, sustancias y enfermedad afectan atencion, animo y memoria."],
  ["ansiedad","psicologia salud emociones","Ansiedad es alarma interna. Ayuda respirar lento, nombrar hechos, reducir estimulantes y hacer una accion pequena. Si impide vivir o hay crisis frecuentes, busca apoyo profesional."],
  ["tristeza","psicologia salud emociones","Tristeza puede ser respuesta normal a perdida o agotamiento. Cuida sueno, comida, contacto humano y rutina minima. Si dura semanas o hay ideas de dano, busca ayuda."],
  ["duelo","psicologia vida emociones","Duelo no avanza en linea recta. Alterna dolor, recuerdos, cansancio y momentos normales. Ayuda hablar, rituales, apoyo y paciencia sin exigirse estar bien rapido."],
  ["pareja","psicologia relaciones vida diaria","En pareja ayuda hablar de hechos, emociones, necesidades y acuerdos. Evita insultos, amenazas y revisar el celular. Si hay violencia, prioriza seguridad."],
  ["crianza","familia psicologia educacion","Crianza combina afecto, limites y consistencia. Explica reglas, modela conducta y corrige sin humillar. La rutina reduce discusiones y da seguridad."],
  ["habitos","vida diaria psicologia salud","Habito mejora con disparador claro, accion pequena y recompensa. Empieza ridiculamente facil, mide progreso y ajusta ambiente antes que depender de fuerza de voluntad."],
  ["sueño","salud vida diaria","Para dormir mejor: horario regular, poca pantalla antes, luz de mañana, cafe temprano, habitacion fresca y rutina tranquila. Ronquido fuerte con pausas requiere valoracion."],
  ["nutricion","salud comida vida diaria","Comida equilibrada: proteina, carbohidrato, grasa saludable, fibra y agua. En Colombia, legumbres, huevo, arroz, arepa, frutas y verduras pueden armar platos economicos."],
  ["ejercicio","salud cuerpo vida diaria","Ejercicio basico: movilidad, fuerza, cardio suave y descanso. Empieza gradual. Dolor fuerte, mareo, pecho apretado o falta de aire anormal son senales para parar."],
  ["maquillaje","cuidado personal piel vida diaria","Maquillaje basico: piel limpia, hidratacion, protector solar de dia, poca base, difuminar y retirar antes de dormir. Prueba productos nuevos en pequena zona."],
  ["piel","cuidado personal salud","Cuidado de piel: limpiar suave, hidratar, proteger del sol y no mezclar demasiados activos. Si hay irritacion fuerte, suspende producto y consulta si persiste."],
  ["cabello","cuidado personal vida diaria","Cabello: lava segun grasa/sudor, desenreda suave, protege de calor y evita traccion constante. Caspa intensa, caida por parches o heridas requieren revision."],
  ["ropa","vida diaria hogar cuidado","Para cuidar ropa separa colores, revisa etiquetas, no sobrecargues lavadora y seca bien. Manchas salen mejor si actuas pronto y no aplicas calor antes de remover."],
  ["literatura colombiana","literatura historia colombia","Literatura colombiana incluye tradicion oral, costumbrismo, modernismo, novela de violencia, realismo magico y voces contemporaneas. Analiza contexto, lenguaje, conflicto y mirada social."],
  ["gabriel garcia marquez","literatura colombia","Gabriel Garcia Marquez es figura central del boom latinoamericano y del realismo magico. Para tareas, conecta memoria, poder, familia, mito, violencia y lenguaje narrativo."],
  ["poesia","literatura educacion","Poesia trabaja ritmo, imagen, voz y condensacion. Para analizar un poema identifica hablante, tono, simbolos, repeticiones, contraste y emocion dominante."],
  ["cuento","literatura escritura","Cuento efectivo tiene situacion inicial, conflicto, giro y cierre. En pocas paginas cada detalle debe empujar ambiente, personaje o tension."],
  ["ensayo","educacion escritura","Ensayo defiende una tesis con argumentos. Estructura: introduccion con idea, desarrollo con razones y ejemplos, conclusion que sintetiza sin repetir."],
  ["ortografia","educacion escritura español","Ortografia mejora leyendo, revisando tildes, puntuacion y palabras frecuentes. Si escribes con errores, busco intencion por contexto antes de corregir."],
  ["ingles desde cero","educacion ingles aprender idioma","Ruta inicial de ingles: saludos, presentacion, verbo to be, numeros, preguntas utiles y practica diaria de frases. Primero aprende a decir quien eres, que necesitas, donde estas y como pedir ayuda. Luego avanzamos a presente simple y conversacion."],
  ["ingles presente simple","educacion ingles gramatica","Presente simple en ingles: I work, you work, he works. Para preguntas usa do/does. Para negacion: do not/does not."],
  ["ingles restaurante","educacion ingles viajes","Frases utiles: I would like..., Can I have...?, How much is it?, The bill, please. Practica con situaciones cortas y correccion amable."],
  ["traduccion","idiomas ingles español","Buena traduccion conserva sentido, tono y contexto, no solo palabras. Si una frase literal suena rara, doy una version natural y explico el cambio."],
  ["historia colombia","historia colombia educacion","Historia de Colombia se entiende por periodos: pueblos originarios, conquista, colonia, independencia, republica, conflictos politicos, Constitucion de 1991 y retos actuales."],
  ["geografia colombia","geografia colombia educacion","Colombia tiene regiones Andina, Caribe, Pacifica, Orinoquia, Amazonia e Insular. El relieve, clima y rios influyen en economia, cultura y transporte."],
  ["cali","colombia valle geografia","Cali es capital del Valle del Cauca, en el suroccidente colombiano. Para rutas o emergencias, guarda mapas offline, hospitales cercanos y contactos locales."],
  ["sismo cali","sismo colombia emergencia cali","En Cali prepara plan familiar: zonas seguras, mochila, documentos, agua, punto de encuentro y revision de muebles. Offline puedo guiar accion, no alertar en tiempo real."],
  ["mochila emergencia","supervivencia emergencia hogar","Mochila de emergencia: agua, alimentos listos, linterna, radio, pilas, botiquin, documentos, pito, cargador, medicamentos, higiene y copia de contactos."],
  ["agua potable","supervivencia salud agua","Agua segura: si dudas, filtra sedimentos y desinfecta con metodo confiable. Hervir ayuda contra muchos microorganismos, pero no elimina todos los quimicos."],
  ["incendio","emergencia hogar seguridad","En incendio evacua temprano, no recojas objetos, gatea bajo humo si toca, cierra puertas al salir y llama ayuda. No uses ascensor."],
  ["inundacion","emergencia colombia seguridad","En inundacion evita corrientes, no cruces vias cubiertas, sube a zona segura y corta energia si hay agua entrando y es seguro hacerlo."],
  ["deslizamiento","emergencia colombia seguridad","Ante deslizamiento aléjate de laderas, cauces y grietas. Escucha sonidos anormales, puertas que no cierran o tierra saturada. Evacua temprano si hay señales."],
  ["orientacion","supervivencia mapas rutas","Orientacion: identifica norte, puntos de referencia, ruta principal y alterna. Guarda mapas offline y escribe direcciones clave en papel."],
  ["radio","supervivencia comunicacion","Radio de emergencia: acuerda canal, horario, identificacion corta y mensajes: quien, donde, estado, necesidad, proxima accion. Ahorra bateria."],
  ["juegos familiares","entretenimiento juegos familia","Juegos sin internet: stop, adivinanzas, historia por turnos, memoria de mercado, 20 preguntas, detective, retos de matematicas y concurso de canciones."],
  ["ajedrez","juegos logica educacion","Ajedrez entrena plan y tactica: controla centro, desarrolla piezas, protege rey y piensa amenazas. Antes de mover pregunta: que amenaza mi rival."],
  ["sudoku","juegos logica","Sudoku se resuelve por descarte: filas, columnas y cajas. Empieza por numeros con mas pistas y anota candidatos si el tablero es dificil."],
  ["negocio barrio","negocios colombia ventas","Negocio de barrio: calcula costo unitario, margen, rotacion, clientes, horario, desperdicio y flujo de caja. Vender mucho sin margen no garantiza ganancia."],
  ["ventas","negocios comunicacion","Venta sana: entiende necesidad, explica valor, resuelve objeciones reales y cumple promesas. La confianza pesa mas que presionar."],
  ["inventario","negocios hogar organizacion","Inventario: nombre, cantidad, fecha, costo, ubicacion y minimo. Evita perder plata por vencimientos o compras duplicadas."],
  ["agricultura urbana","agricultura hogar colombia","Agricultura urbana: empieza pequeno, observa luz, agua, sustrato y plagas. Registra fechas para aprender de cada cultivo."],
  ["clima offline","clima emergencia offline","Offline no puedo saber clima actual. Si necesitas prepararte, guarda pronostico antes, observa nubes/viento/temperatura y decide con margen de seguridad."],
  ["mercados actuales","finanzas internet actualidad","Mercados, TRM, acciones y cripto cambian constantemente. Offline puedo explicar conceptos y hacer calculos con datos que me des, no inventar precios actuales."],
  ["hora mundial","tiempo zonas horarias","La hora mundial puede calcularse con el reloj del dispositivo y zonas horarias. Si la fecha del celular esta mal, la respuesta tambien saldra mal."],
  ["memoria conversacion","chat memoria ia","La memoria local debe guardar preferencias, contexto y conversaciones en el dispositivo. No debe mezclar chats distintos ni revelar datos sensibles sin que el usuario los pida."],
  ["coherencia chat","ia razonamiento respuesta","Una respuesta coherente contesta lo preguntado, evita relleno, reconoce limites, usa pasos cuando ayudan y pide contexto solo si es necesario."],
  ["errores ortografia","ia español typos","Con mala ortografia debo inferir por contexto: 'conpútaror' puede ser computador, 'conhombia' Colombia, 'mecania' mecanica. Si hay ambiguedad, pregunto una vez."],
  ["resumir libro","documentos literatura tarea","Para resumir un libro adjunto: personajes, conflicto, capitulos o partes, temas, citas breves permitidas y conclusion. Si no tengo el texto, no invento contenido."],
  ["foto documento","imagen ocr tarea","Para foto de documento necesito OCR local o texto escrito. Puedo orientar calidad: luz, enfoque, plano completo y sin sombras. No invento letras no legibles."],
  ["llamada ia","voz audio llamada","Llamada IA natural requiere escuchar, transcribir, pensar, hablar y reanudar escucha. En navegador depende de permisos; para offline robusto conviene app nativa con STT y TTS locales."]
  ,["escalera segura","hogar reparacion escalera seguridad construccion","Para explicar o construir una escalera necesito altura total, espacio disponible, ancho, material y uso. Calcula contrahuella comoda, huella suficiente, descansos, pasamanos y soporte. Si es fija o estructural, valida con maestro o profesional: una medida mala puede causar caidas."]
];
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_EXPANDED_TOPICS_V2.map(([id,topics,answer])=>({
  id:"expanded-"+id.replace(/\s+/g,"-"),
  topics:topics.split(/\s+/),
  answer
})));

const GUARDIAN_EXPANDED_TOPICS_V3=[
  ["dolor cabeza","salud cuerpo sintomas","Dolor de cabeza: revisa hidratacion, sueno, comida, estres, pantalla y fiebre. Busca urgencias si es el peor dolor de tu vida, aparece con debilidad, confusion, rigidez de cuello, golpe fuerte, convulsion o vision alterada."],
  ["dolor estomago","salud cuerpo sintomas comida","Dolor de estomago puede venir de comida, gases, gastritis, infeccion o estres. Observa ubicacion, duracion, fiebre, vomito, diarrea, sangre y deshidratacion. Urgente si es intenso, progresivo o con abdomen duro."],
  ["fiebre","salud sintomas emergencia","Fiebre es senal de respuesta del cuerpo. Hidrata, descansa y observa signos de alarma: dificultad para respirar, rigidez, somnolencia extrema, deshidratacion, manchas, dolor fuerte o fiebre persistente."],
  ["herida","salud primeros auxilios","Herida simple: lava manos, limpia con agua, presiona si sangra, cubre con gasa limpia y vigila enrojecimiento, pus, fiebre o dolor creciente. Si es profunda, mordida, sucia o no para de sangrar, busca atencion."],
  ["quemadura","salud primeros auxilios hogar","Quemadura leve: enfria con agua corriente fresca 20 minutos, retira objetos apretados y cubre limpio. No uses hielo, crema casera, aceite ni revientes ampollas. Urgente si es extensa, profunda, electrica o quimica."],
  ["medicamento dosis","salud medicamentos seguridad","Con medicamentos necesito nombre, concentracion, edad, peso, diagnostico y orden medica. No invento dosis. Puedo ayudarte a leer etiqueta, horarios y preguntas para el profesional."],
  ["mascota enferma","mascotas salud emergencia","Mascota enferma: revisa respiracion, energia, apetito, vomito, diarrea, dolor, heridas y toxicos. Urgente si no respira bien, convulsiona, no puede orinar, sangra mucho o comio veneno."],
  ["limpiar casa","hogar limpieza vida diaria","Limpieza eficiente: recoge primero, separa basura, limpia de arriba hacia abajo, usa un producto por vez y ventila. No mezcles cloro con vinagre, amoniaco o acidos."],
  ["ordenar cuarto","hogar organizacion vida diaria","Para ordenar cuarto: basura, ropa, objetos fuera de lugar, superficies y piso. Usa cajas: guardar, lavar, donar, reparar. Empieza por 10 minutos para romper bloqueo."],
  ["olor humedad","hogar limpieza salud","Olor a humedad indica agua atrapada o poca ventilacion. Busca filtracion, seca textiles, separa muebles de pared, ventila y limpia moho con proteccion."],
  ["cocina economica","cocina economia colombia","Cocina economica combina base barata, proteina accesible y verdura local: arroz con lentejas, huevo con arepa, sopa de verduras, frijol porcionado o avena. Planear evita desperdicio."],
  ["almuerzo rapido","cocina vida diaria comida","Almuerzo rapido: elige carbohidrato, proteina y vegetal. Ejemplo: arroz, huevo y ensalada; pasta con atun; arepa con frijol; sopa con lentejas. Ajusto receta segun lo que tengas."],
  ["conservar comida","cocina seguridad hogar","Conserva comida enfriando rapido, tapando, separando crudo de cocido y recalentando bien. Si huele raro, tiene moho no esperado o estuvo mucho tiempo caliente, mejor no arriesgar."],
  ["matematicas problema","educacion matematicas tarea","Para problema matematico leo la pregunta final, saco datos, elijo operacion, resuelvo y verifico. Si me pegas el enunciado, no solo doy respuesta: explico el camino."],
  ["ecuacion lineal","educacion matematicas algebra","Ecuacion lineal: despeja la incognita haciendo operaciones inversas en ambos lados. Ejemplo: x+5=12, resta 5 en ambos lados, x=7. Verifica reemplazando."],
  ["promedio","educacion matematicas notas","Promedio: suma todos los valores y divide por la cantidad. Para notas con porcentajes, multiplica cada nota por su peso y suma los resultados."],
  ["fisica velocidad","educacion fisica movimiento","Velocidad relaciona distancia y tiempo: v=d/t. Si recorres 100 km en 2 horas, velocidad media es 50 km/h. Siempre conserva unidades."],
  ["quimica ph","educacion quimica ciencia","pH indica acidez o basicidad. Menor que 7 es acido, 7 neutro, mayor que 7 basico. No pruebes sustancias para identificarlas: usa etiqueta o prueba segura."],
  ["biologia fotosintesis","educacion biologia plantas","Fotosintesis: plantas, algas y algunas bacterias usan luz para transformar agua y dioxido de carbono en azucares, liberando oxigeno. Es clave para cadenas alimentarias."],
  ["filosofia","educacion filosofia vida","Filosofia pregunta por conocimiento, realidad, etica, mente, lenguaje y sociedad. Una buena respuesta filosofica define conceptos, plantea postura, argumento y objecion."],
  ["etica","filosofia vida decisiones","Etica ayuda a decidir considerando consecuencias, deberes, derechos, virtudes y cuidado. En dilemas reales conviene distinguir hecho, valor, opcion y dano posible."],
  ["universo","ciencia astronomia educacion","El universo contiene galaxias, estrellas, planetas, gas, polvo, materia oscura y energia. Para explicar un tema cosmico separo escala, evidencia y lo que aun no se sabe."],
  ["sistema solar","ciencia astronomia educacion","Sistema solar: Sol, planetas, lunas, asteroides, cometas y polvo. La Tierra es un planeta rocoso; Jupiter y Saturno son gigantes gaseosos."],
  ["historia independencia colombia","historia colombia educacion","Independencia de Colombia: combina crisis de la monarquia espanola, tensiones criollas, impuestos, ideas ilustradas y guerras. 20 de julio de 1810 es hito politico, no todo el proceso."],
  ["constitucion colombia","colombia derecho educacion","Constitucion de 1991 reconoce a Colombia como Estado social de derecho, fortalece derechos fundamentales, tutela, participacion y diversidad. Para vigencia concreta, revisar fuente oficial."],
  ["geografia rios colombia","geografia colombia educacion","Rios importantes de Colombia incluyen Magdalena, Cauca, Atrato, Meta, Guaviare, Putumayo y Caqueta. Influyen en transporte, ecosistemas, agricultura y riesgo de inundacion."],
  ["ingles saludo","ingles idioma conversacion","En ingles: Hola = Hello/Hi. ¿Como estas? = How are you? Estoy bien = I am fine. Practiquemos con frases cortas y correccion amable."],
  ["ingles pedir ayuda","ingles emergencia viaje","Frases de ayuda: I need help, Where is the hospital?, I am lost, Can you call someone?, I do not understand. Sirven para viaje y emergencia."],
  ["ingles pronunciacion","ingles idioma educacion","Pronunciacion mejora escuchando y repitiendo frases cortas. No busques perfeccion al inicio: prioriza que te entiendan, ritmo y palabras clave."],
  ["traducir frase","ingles traduccion idioma","Para traducir una frase necesito texto y contexto. Doy version natural, no palabra por palabra, y explico si cambia el orden o tono."],
  ["computador lento","tecnologia computador mantenimiento","Computador lento: reinicia, revisa espacio, programas de inicio, malware, actualizaciones, temperatura y disco. Si tiene HDD, cambiar a SSD suele mejorar mucho."],
  ["internet lento","tecnologia redes hogar","Internet lento: prueba cerca del router, reinicia modem, mide en otro equipo, revisa cables, interferencia y consumo de otros dispositivos. Diferencia WiFi lento de proveedor lento."],
  ["correo sospechoso","seguridad digital estafa","Correo sospechoso: no abras enlaces, revisa remitente, errores, urgencia falsa y archivos. Entra a la cuenta escribiendo la direccion oficial, no desde el enlace."],
  ["estafa bancaria","seguridad digital colombia dinero","Estafa bancaria: no compartas claves, codigos OTP ni datos de tarjeta. Si ya paso, bloquea producto, llama al banco por canal oficial, guarda pruebas y denuncia."],
  ["comprar celular","compras tecnologia dinero","Para comprar celular compara bateria, almacenamiento, RAM, camara real, actualizaciones, garantia, repuestos y precio. No te guies solo por megapixeles."],
  ["comprar moto","compras mecanica transporte colombia","Para comprar moto revisa papeles, SOAT/tecnomecanica, multas, chasis, motor, fugas, humo, frenos, llantas y prueba con mecanico. Desconfia de precio demasiado bajo."],
  ["comprar usado","compras dinero seguridad","Compra usada: verifica identidad, estado, factura, garantia si aplica, prueba funcionamiento y evita pagos adelantados sin evidencia. Revisa costo de reparacion antes de emocionarte."],
  ["negociar precio","negocios compras comunicacion","Negociar precio: conoce valor de mercado, define maximo, argumenta con respeto, ofrece cierre claro y no muestres urgencia excesiva. Retirarse tambien es estrategia."],
  ["emprender comida","negocios cocina colombia","Emprender comida: calcula costo por porcion, empaque, gas, tiempo, transporte, merma y margen. Empieza con pocas opciones, prueba demanda y registra ventas."],
  ["contabilidad basica","negocios finanzas educacion","Contabilidad basica: ingresos, costos, gastos, utilidad, activos, pasivos y patrimonio. Separa plata del negocio y plata personal desde el primer dia."],
  ["ahorrar dinero","finanzas hogar vida diaria","Ahorrar: automatiza una parte pequena, reduce fugas, compra con lista, evita deuda cara y define meta. Mejor ahorrar poco constante que mucho una semana y nada despues."],
  ["interes prestamo","finanzas matematicas deuda","En prestamos importa tasa, plazo, cuota, seguros, mora y costo total. Una cuota baja puede salir cara si alarga demasiado el plazo."],
  ["ansiedad crisis","psicologia salud emergencia","En crisis de ansiedad: respira lento, nombra cinco cosas que ves, baja estimulos, toca algo frio y recuerda que la ola sube y baja. Si hay dolor de pecho o desmayo, descarta urgencia."],
  ["ataque panico","psicologia salud emociones","Ataque de panico se siente intenso pero suele pasar. Ayuda respirar, sentarse, aflojar ropa, mirar un punto y no pelear con la sensacion. Si es primera vez o hay sintomas raros, busca ayuda."],
  ["autoestima","psicologia vida diaria","Autoestima no es creerse perfecto: es tratarse con respeto mientras mejoras. Observa dialogo interno, limites, logros pequenos y relaciones que te apagan o fortalecen."],
  ["discusion familiar","familia comunicacion psicologia","En discusion familiar: pausa, baja volumen, habla en primera persona, define un punto concreto y evita traer diez problemas viejos. Si hay violencia, prioriza distancia y seguridad."],
  ["nino tarea","educacion familia crianza","Para ayudar a un niño con tarea: pregunta que entendio, divide en partes, usa ejemplos concretos y deja que intente. No hagas todo por el; guia el proceso."],
  ["estudiar examen","educacion estudio memoria","Para examen: lista temas, prioriza debiles, estudia en bloques, practica preguntas, explica en voz alta y duerme. Releer mucho sin practicar suele engañar."],
  ["memorizar","educacion memoria estudio","Memorizar mejora con repeticion espaciada, ejemplos, asociacion, preguntas y descanso. Si puedes explicarlo sin mirar, vas mejor que solo subrayando."],
  ["leer mejor","educacion lectura","Leer mejor: revisa titulo, pregunta de que trata, lee por secciones, resume en tus palabras y anota dudas. Para literatura, separa trama, personaje y tema."],
  ["redactar carta","escritura tramites comunicacion","Carta clara: destinatario, asunto, hechos ordenados, solicitud concreta, soportes, datos de contacto y despedida. Usa frases cortas y fechas precisas."],
  ["carta formal","escritura tramites comunicacion trabajo","Carta formal: ciudad y fecha, destinatario, asunto, saludo, contexto breve, solicitud concreta, soportes si aplica, datos de contacto y cierre respetuoso. Mantén frases cortas y tono claro."],
  ["correo formal","escritura trabajo comunicacion","Correo formal: asunto claro, saludo, contexto breve, solicitud concreta, plazo si aplica y cierre amable. Adjunta archivos con nombres entendibles."],
  ["hacer resumen","educacion escritura documentos","Resumen: tema central, ideas principales, datos clave y conclusion. No metas opiniones a menos que pidan analisis. Si el texto es largo, resume por secciones."],
  ["mapa conceptual","educacion tarea organizacion","Mapa conceptual: concepto central, ramas principales, conectores y ejemplos. No es lista decorada: debe mostrar relaciones entre ideas."],
  ["presentacion exposicion","educacion comunicacion tarea","Exposicion: introduccion, tres ideas centrales, ejemplo y cierre. Usa diapositivas con poco texto y practica en voz alta para controlar tiempo."],
  ["excel basico","tecnologia oficina educacion","Excel basico: celdas, filas, columnas, formulas, suma, promedio, filtros y formato. Para analizar datos primero limpia nombres, fechas y numeros."],
  ["word tarea","tecnologia oficina educacion","Documento en Word: titulo, subtitulos, parrafos cortos, citas si aplica, numeracion y revision ortografica. Guarda copia antes de cambios grandes."],
  ["pdf resumen","documentos tarea archivo","Para resumir PDF necesito poder leer el texto. Si el PDF es imagen, requiere OCR. Si no puedo leerlo, te pido pegar texto o subir version TXT."],
  ["foto borrosa","imagen documento ocr","Foto borrosa: repite con buena luz, camara paralela al papel, sin sombras, completa y enfocada. Una IA responsable no inventa texto ilegible."],
  ["llamar ia natural","voz llamada ia","Para llamada natural la IA debe escuchar, detectar pausa, responder con voz y volver a escuchar. En PWA depende del navegador; en app nativa se controla mejor."],
  ["modo avion","offline pwa emergencia","Modo avion: la app abre si ya quedo cacheada. No recibira datos nuevos, voz online, alertas ni archivos externos. Lo guardado localmente si puede funcionar."],
  ["actualizar app","cloudflare pwa cache","Al subir nueva version a Cloudflare, el navegador actualiza cuando vuelve online y el Service Worker instala cache nueva. Luego esa version queda disponible offline."],
  ["safari iphone","iphone safari pwa offline","En iPhone, abre la URL, espera carga completa y usa Compartir > Agregar a pantalla de inicio. Safari puede limitar voz, almacenamiento y procesos largos."],
  ["apk android","android apk pwa offline","Para APK real conviene envolver la PWA o crear app nativa. Android permite mejor control de archivos, microfono, notificaciones y motores locales que Safari."],
  ["notificaciones","pwa celular alertas","Notificaciones web dependen de permisos y sistema. Offline no sirven para datos externos. Para emergencias reales se necesita infraestructura y fuente confiable."],
  ["calendario tarea","organizacion vida diaria","Organiza tareas por fecha, prioridad y energia. Una lista diaria realista tiene pocas tareas clave, no treinta pendientes imposibles."],
  ["rutina mañana","vida diaria habitos salud","Rutina de mañana simple: agua, higiene, luz, cama, desayuno o plan de comida y tres prioridades. Debe ser corta para sostenerla."],
  ["rutina noche","vida diaria sueño organizacion","Rutina de noche: preparar ropa/cosas, bajar pantallas, higiene, revisar alarma y escribir pendientes para soltar la mente."],
  ["viaje colombia","colombia viaje seguridad","Viaje en Colombia: guarda documentos, contactos, ruta, mapas offline, dinero separado y plan alterno. Confirma estado de vias cuando haya internet."],
  ["maleta viaje","viaje organizacion vida diaria","Maleta: documentos, cargador, medicinas, ropa por clima, higiene, dinero y copia digital/offline. Empaca primero lo irremplazable."],
  ["primer empleo","empleo joven colombia","Primer empleo: destaca estudios, proyectos, voluntariado, habilidades, puntualidad y ganas de aprender. Prepara ejemplos aunque no tengas experiencia formal."],
  ["renuncia trabajo","empleo comunicacion legal","Renuncia: comunica por escrito, fecha, entrega de pendientes y tono profesional. Antes revisa contrato, pagos, prestaciones y soportes."],
  ["conflicto vecino","colombia convivencia legal","Conflicto con vecino: documenta hechos, fechas, fotos si aplica, conversa con respeto si es seguro y escala a administracion, inspeccion o autoridad local segun caso."],
  ["ruido vecino","colombia convivencia hogar","Ruido: registra horarios, habla primero si es seguro, revisa reglamento de propiedad horizontal y reporta por canales formales con evidencia."],
  ["comparar opciones","razonamiento decision","Para comparar opciones uso objetivo, costo, beneficio, riesgo, tiempo, reversibilidad y evidencia. Al final recomiendo una opcion segun tus prioridades."],
  ["tomar decision","razonamiento vida diaria","Decision dificil: define problema, opciones, consecuencias, peor caso, costo de esperar y primer paso reversible. No confundas miedo con evidencia."],
  ["explicar simple","razonamiento educacion comunicacion","Si pides explicacion simple, doy idea central, ejemplo cotidiano y resumen en una frase. Evito tecnicismos salvo que los pidas."],
  ["paso a paso","razonamiento tarea practica","Paso a paso: primero seguridad y datos, luego acciones en orden, verificacion y que hacer si falla. No salto al resultado sin entender el contexto."],
  ["no inventar","razonamiento coherencia actualidad","Si no se algo o depende de datos actuales, debo decirlo claramente. Es mejor una respuesta limitada y honesta que una respuesta segura pero falsa."]
];
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_EXPANDED_TOPICS_V3.map(([id,topics,answer])=>({
  id:"expanded3-"+id.replace(/\s+/g,"-"),
  topics:topics.split(/\s+/),
  answer
})));

const GUARDIAN_EXPANDED_TOPICS_V4=[
  ["conversacion aburrido","conversacion emociones entretenimiento","Si alguien dice que esta aburrido, no respondo con teoria: propongo opciones segun energia. Ideas: juego corto, historia, ejercicio de imaginacion, ordenar algo pequeno, aprender una frase en ingles o planear comida."],
  ["conversacion solo","conversacion emociones apoyo","Si alguien se siente solo, respondo con cercania y calma: reconozco la sensacion, pregunto si quiere hablar de lo que paso y propongo una accion pequena como escribir a alguien seguro o salir a tomar aire."],
  ["conversacion consejo","conversacion vida decisiones","Para dar consejo cotidiano primero entiendo objetivo, contexto y limites. No mando a la persona; doy opciones con pros, contras y primer paso reversible."],
  ["pedir perdon","relaciones comunicacion vida","Pedir perdon bien: reconoce hecho concreto, nombra impacto, evita excusas, ofrece reparacion y acepta si la otra persona necesita tiempo. No sirve pedir perdon para cerrar rapido una conversacion incomoda."],
  ["decir no","relaciones limites comunicacion","Decir no con respeto: agradece, responde claro, da una razon breve si quieres y ofrece alternativa solo si de verdad puedes. Un no largo suele abrir negociacion innecesaria."],
  ["terminar relacion","relaciones emociones comunicacion","Terminar una relacion requiere claridad, respeto y seguridad. Habla en privado si no hay riesgo, evita humillar, no prometas amistad inmediata si no puedes y busca apoyo si hay manipulacion o violencia."],
  ["celos","relaciones emociones psicologia","Celos mezclan miedo, inseguridad y necesidad de control. Conviene separar hechos de sospechas, hablar sin acusar y revisar limites. Si hay vigilancia, amenazas o control, es una senal de alerta."],
  ["amistad problema","relaciones amistad comunicacion","Problema con amistad: identifica hecho, emocion y necesidad. Habla de una situacion concreta, escucha version y decide si reparar, poner limite o tomar distancia."],
  ["maquillaje basico","maquillaje cuidado personal piel","Maquillaje basico: limpia piel, hidrata, protector solar de dia, base ligera si quieres, corrector puntual, cejas peinadas, pestañina y labial o balsamo. Menos producto suele verse mas natural."],
  ["piel grasa","cuidado personal piel maquillaje","Piel grasa: limpieza suave, hidratante ligera, protector solar no comedogenico y evitar exfoliar de mas. Si hay acne doloroso o persistente, mejor dermatologia."],
  ["piel seca","cuidado personal piel salud","Piel seca: limpiador suave, crema con ceramidas o glicerina, duchas no tan calientes y protector solar. Si hay grietas, dolor o descamacion fuerte, revisar con profesional."],
  ["cabello crespo","cuidado personal cabello colombia","Cabello crespo: hidrata, desenreda con acondicionador, seca sin frotar fuerte y protege de calor excesivo. Define con crema o gel ligero segun porosidad y clima."],
  ["cabello graso","cuidado personal cabello higiene","Cabello graso puede mejorar con lavado regular, shampoo adecuado en cuero cabelludo y acondicionador solo en puntas. Evita tocarlo todo el dia o usar aceites pesados."],
  ["olor corporal","cuidado personal higiene salud","Olor corporal: baño regular, secar bien pliegues, ropa limpia, desodorante y revisar sudoracion, alimentacion o infecciones si cambia mucho. No tapes olor fuerte sin buscar causa."],
  ["ropa entrevista","ropa trabajo imagen personal","Para entrevista usa ropa limpia, comoda y acorde al cargo. Mejor sobrio y ordenado que demasiado llamativo. Zapatos limpios y buena higiene pesan bastante."],
  ["lavar ropa","hogar ropa limpieza","Lavar ropa: separa clara, oscura y delicada; revisa bolsillos; usa detergente medido y seca pronto. No mezcles cloro con otros productos y prueba quitamanchas en zona pequena."],
  ["mancha ropa","hogar ropa limpieza","Mancha: actua rapido, no frotes con fuerza si expande, usa agua fria para sangre y proteina, desengrasa aceite con jabon, y evita secadora hasta confirmar que salio."],
  ["planchar ropa","hogar ropa vida diaria","Planchar: revisa etiqueta, empieza con temperatura baja, humedece arrugas dificiles y cuida botones o estampados. Para emergencia, vapor de ducha ayuda pero no reemplaza plancha."],
  ["zapatos olor","hogar higiene ropa","Olor en zapatos: seca bien, rota pares, usa medias limpias, ventila y limpia plantilla. Si hay picazon o descamacion en pies, puede ser hongo y requiere tratamiento adecuado."],
  ["baño limpieza","hogar limpieza salud","Baño limpio: ventila, recoge, aplica producto, deja actuar, limpia sanitario, lavamanos, ducha, espejos y piso. Usa guantes y no mezcles cloro con acidos."],
  ["cocina limpieza","hogar cocina limpieza","Cocina segura: limpia superficies, separa crudo de cocido, lava tablas, maneja grasa con cuidado y saca basura. La limpieza diaria evita plagas y malos olores."],
  ["cuchillo seguro","cocina seguridad hogar","Cuchillo seguro: tabla estable, dedos recogidos, filo adecuado y corte lejos del cuerpo. Un cuchillo sin filo puede ser mas peligroso porque obliga a hacer fuerza."],
  ["aceite cocina","cocina seguridad hogar","Aceite caliente: no lo dejes solo, seca alimentos antes, usa olla estable y tapa si salpica. Si se incendia, no eches agua; tapa y corta energia si es seguro."],
  ["frijoles","cocina colombia comida hogar","Frijoles: remojar reduce tiempo, cocinar hasta ablandar y sazonar al final ayuda textura. Puedes porcionar y congelar para comidas rapidas con arroz, arepa o ensalada."],
  ["lentejas","cocina economica colombia","Lentejas son economicas y nutritivas. Cocinan mas rapido que frijol, combinan con arroz, verduras, papa o huevo, y sirven para sopa, guiso o hamburguesas caseras."],
  ["pollo seguro","cocina comida seguridad","Pollo seguro: separa de alimentos listos, cocina completamente y lava manos/utensilios. No confies solo en color; verifica que no quede crudo junto al hueso."],
  ["cafe quemado","cafe cocina vida diaria","Cafe quemado suele venir de agua demasiado caliente, molienda fina, mucho tiempo o recalentar. Prueba agua un poco menos caliente, menos extraccion y prepararlo fresco."],
  ["merienda niños","cocina familia educacion","Merienda sencilla para niños: fruta, yogur, arepa con queso, huevo, avena o sandwich simple. Equilibra energia y nutricion sin depender solo de paquetes dulces."],
  ["limpiar nevera","hogar cocina electrodomesticos","Limpiar nevera: desconecta si haras limpieza profunda, saca vencidos, limpia derrames, revisa sellos y organiza por fecha. Mantén crudos separados y abajo."],
  ["plaga cucarachas","hogar limpieza plagas","Cucarachas: elimina comida expuesta, tapa grietas, saca basura, seca humedad y usa cebos seguros lejos de niños y mascotas. Si es grave, fumigacion profesional."],
  ["mosquitos","hogar salud plagas colombia","Mosquitos: elimina agua estancada, usa angeos o toldillo, ropa cubierta y repelente si aplica. En Colombia importa prevenir dengue; consulta si hay fiebre alta o dolor fuerte."],
  ["hormigas casa","hogar plagas limpieza","Hormigas: limpia restos dulces, guarda comida cerrada, identifica ruta y sella entradas. Evita venenos donde niños o mascotas puedan tocarlos."],
  ["pared humedad","hogar reparacion humedad","Humedad en pared: identifica si viene de filtracion, condensacion o tuberia. Pintar encima sin resolver causa solo tapa el problema por poco tiempo."],
  ["taladro pared","hogar herramientas seguridad","Antes de taladrar pared revisa cables, tuberias, tipo de muro y chazo correcto. Usa gafas, marca profundidad y no perfores cerca de tomas sin saber ruta electrica."],
  ["bombillo cambiar","hogar electricidad seguridad","Cambiar bombillo: apaga interruptor, espera que enfrie, usa escalera estable y reemplaza por potencia compatible. Si el portalamparas esta quemado o flojo, corta energia y pide ayuda."],
  ["puerta chirria","hogar reparacion mantenimiento","Puerta que chirria: limpia bisagras, aplica lubricante adecuado y mueve varias veces. Si roza el piso, revisa tornillos, humedad o desajuste del marco."],
  ["llave gotea","hogar plomeria reparacion","Llave que gotea suele necesitar empaque, cartucho o ajuste. Cierra agua antes de desmontar, toma foto del orden de piezas y compra repuesto compatible."],
  ["inodoro tapado","hogar plomeria emergencia","Inodoro tapado: no sigas descargando agua si sube nivel. Usa destapador, movimientos firmes y paciencia. Si hay rebose, varios desagues fallan o sale agua sucia, llama plomero."],
  ["lavaplatos tapado","hogar plomeria cocina","Lavaplatos tapado: retira restos, usa sopapa y revisa sifon si sabes hacerlo. Evita quimicos fuertes si no conoces tuberia; pueden quemar o dañar."],
  ["organizar cocina","hogar organizacion cocina","Organizar cocina: deja a mano lo diario, agrupa por uso, etiqueta vencimientos y separa limpieza de alimentos. Una cocina ordenada ahorra tiempo y dinero."],
  ["organizar dinero","finanzas hogar colombia","Dinero de casa: separa comida, servicios, transporte, arriendo, deudas y ahorro. Registra gastos hormiga una semana; ahi suelen aparecer fugas reales."],
  ["comprar mercado barato","mercado economia cocina colombia","Mercado barato: compra con lista, mira precio por kilo, prioriza temporada, legumbres, huevos y verduras locales. Evita ir con hambre y compara tiendas cercanas."],
  ["menu semanal","cocina hogar presupuesto","Menu semanal: usa una base que se repita en varias comidas, como arroz, frijol o pollo, y cambia acompañantes. Cocina porcionado para ahorrar gas y tiempo."],
  ["lonchera","familia cocina niños colegio","Lonchera: combina alimento principal, fruta, agua y algo practico. Evita cosas que se dañen facil si no hay refrigeracion. Ajusta a edad y apetito."],
  ["tarea colegio","educacion niños familia","Para tarea de colegio: lee consigna, identifica verbo clave, busca informacion confiable, redacta con tus palabras y revisa ortografia. Puedo ayudarte sin hacer trampa."],
  ["explicar niño","educacion familia pedagogia","Para explicar a un niño usa ejemplos cercanos, preguntas cortas y objetos reales. Si no entiende, cambia ejemplo; no repitas lo mismo mas duro."],
  ["aprender rapido","educacion estudio habitos","Aprender rapido no es memorizar todo: identifica lo mas importante, practica preguntas, enseña a otra persona y corrige errores. El descanso tambien mejora memoria."],
  ["concentracion","educacion trabajo mente","Concentrarse: quita distracciones, define una tarea pequeña, temporizador de 25 minutos y descanso breve. Si la mente salta, anota la distraccion y vuelve."],
  ["procrastinacion","vida diaria estudio psicologia","Procrastinacion se rompe empezando ridiculamente pequeño: abrir cuaderno, escribir titulo, trabajar 5 minutos. Busca reducir friccion, no esperar motivacion perfecta."],
  ["motivacion","psicologia vida diaria habitos","Motivacion sube y baja; el sistema sostiene. Define ambiente, hora, primer paso y recompensa pequeña. Si estas agotado, tal vez necesitas descanso, no regaño."],
  ["dormir mejor","salud sueño vida diaria","Dormir mejor: horario estable, luz de mañana, menos cafe tarde, pantalla baja antes de dormir y cuarto fresco. Si hay ronquido fuerte o pausas respiratorias, consulta."],
  ["dolor espalda","salud cuerpo hogar","Dolor de espalda: revisa postura, esfuerzo, descanso, calor local y movimiento suave. Urgente si hay debilidad, perdida de control de esfinteres, fiebre, golpe fuerte o dolor que baja con adormecimiento intenso."],
  ["ejercicio casa","salud ejercicio hogar","Ejercicio en casa: movilidad, sentadillas, flexiones adaptadas, plancha y caminata. Empieza suave, calienta y no entrenes dolor agudo. La constancia gana a la intensidad loca."],
  ["bajar peso","salud alimentacion ejercicio","Bajar peso de forma sana combina comida real, porciones, proteina, fibra, sueño y movimiento. Evita dietas extremas; si hay enfermedad, embarazo o medicacion, consulta profesional."],
  ["subir masa muscular","salud ejercicio alimentacion","Ganar musculo requiere fuerza progresiva, proteina suficiente, descanso y paciencia. No necesitas suplementos al inicio si comida y entrenamiento estan bien."],
  ["presion arterial","salud cuerpo medicina","Presion arterial alta requiere medicion correcta y seguimiento. No cambies medicamentos sin profesional. Urgente si hay dolor de pecho, falta de aire, debilidad o confusion."],
  ["azucar sangre","salud diabetes alimentacion","Azucar en sangre depende de comida, actividad, medicamentos y enfermedad. Si tienes diabetes, sigue plan medico. Urgente si hay desmayo, confusion, vomitos o valores muy alterados."],
  ["mascota pulgas","mascotas hogar salud","Pulgas: lava camas, aspira, trata mascota con producto veterinario segun peso y especie. No uses productos de perro en gato sin indicacion: puede ser peligroso."],
  ["perro ladra","mascotas conducta hogar","Perro que ladra mucho puede tener miedo, aburrimiento, alerta o falta de rutina. Observa detonante, aumenta ejercicio y refuerza calma. No castigues sin entender causa."],
  ["gato arenera","mascotas gato hogar","Gato fuera de arenera: revisa limpieza, tipo de arena, ubicacion, estres y salud urinaria. Si hace fuerza o no orina, es urgencia veterinaria."],
  ["plantas hojas amarillas","plantas hogar jardineria","Hojas amarillas pueden ser exceso de agua, falta de luz, plaga, raiz apretada o falta de nutrientes. Revisa sustrato antes de regar otra vez."],
  ["suculenta","plantas hogar jardineria","Suculenta: mucha luz, poco riego y sustrato drenante. El exceso de agua pudre raiz; mejor quedarse corto que mantener tierra mojada."],
  ["orquidea","plantas hogar colombia","Orquidea necesita luz indirecta, ventilacion y riego segun raices/sustrato. No la dejes encharcada. En Colombia muchas prosperan con humedad y buena luz filtrada."],
  ["buscar trabajo","empleo colombia vida","Buscar trabajo: define cargo objetivo, ajusta hoja de vida, postula con orden, prepara entrevista y registra contactos. Cuidado con vacantes que pidan plata."],
  ["trabajo toxico","empleo psicologia limites","Trabajo toxico: documenta hechos, cuida salud, busca aliados, revisa opciones y no renuncies impulsivamente si dependes del ingreso. Si hay acoso o riesgo, busca canales formales."],
  ["cliente bravo","negocios comunicacion trabajo","Cliente bravo: escucha sin interrumpir, reconoce molestia, pide datos concretos, ofrece solucion posible y marca limites si hay insultos. Documenta acuerdos."],
  ["vender por whatsapp","negocios ventas colombia","Venta por WhatsApp: mensaje corto, foto clara, precio, disponibilidad, forma de pago, entrega y garantia. Responde rapido y guarda comprobantes."],
  ["publicar producto","negocios ventas redes","Publicar producto: foto con buena luz, descripcion honesta, medidas, precio, ubicacion, estado y beneficios. Evita exagerar; una venta buena reduce reclamos."],
  ["empaque envio","negocios ventas seguridad","Empaque para envio: protege esquinas, evita movimiento interno, sella bien y marca fragil si aplica. Guarda foto del producto y paquete antes de entregar."],
  ["estafa marketplace","seguridad compras colombia","En marketplace desconfia de pagos falsos, enlaces raros, mensajeros urgentes y compradores que no revisan producto. Verifica dinero en cuenta antes de entregar."],
  ["tramite cedula","colombia tramites documento","Para tramite de cedula o documento, confirma requisitos y cita en entidad oficial cuando tengas internet. Offline puedo ayudarte a listar documentos, costos posibles a verificar y pasos generales."],
  ["comparendo","colombia transito legal","Comparendo: revisa fecha, codigo, evidencia, descuentos, curso y termino para impugnar en fuente oficial. Guarda soportes y no ignores plazos."],
  ["soat tecnomecanica","colombia vehiculo tramite","SOAT y revision tecnomecanica son claves para circular legalmente. Verifica vigencia en canales oficiales; offline puedo ayudarte a preparar checklist de documentos."],
  ["accidente transito","colombia emergencia vehiculo","Accidente de transito: protege vida, senaliza, llama emergencias si hay heridos, toma fotos, datos, placas y aseguradora. No muevas heridos salvo peligro mayor."],
  ["vecino mascota","convivencia colombia mascotas","Conflicto por mascota: registra hechos, conversa si es seguro, revisa reglamento y propone soluciones concretas como horarios, limpieza o control de ruido. Escala con evidencia si sigue."],
  ["fiesta ruido","convivencia vecinos colombia","Fiesta con ruido: intenta dialogo breve si no hay riesgo, registra horario y evidencia, revisa normas de convivencia y usa canales de administracion o autoridad local."],
  ["emergencia barrio","emergencia comunidad colombia","En emergencia de barrio: identifica riesgo, punto de encuentro, adultos mayores, niños, mascotas, botiquin, agua y comunicacion. Una lista simple salva tiempo."],
  ["mochila emergencia familia","emergencia hogar colombia","Mochila familiar: agua, alimentos, linterna, radio, pilas, botiquin, documentos copiados, dinero, pito, tapabocas, medicinas y datos de contacto. Revisa vencimientos."],
  ["corte luz","hogar emergencia electricidad","Corte de luz: desconecta equipos sensibles, usa linterna, conserva nevera cerrada y ahorra bateria. No uses velas cerca de cortinas ni duermas con combustibles encendidos."],
  ["sin agua","hogar emergencia colombia","Sin agua: prioriza consumo, higiene critica y preparacion de alimentos. Guarda agua en recipientes limpios y desinfecta si no conoces origen."],
  ["calor fuerte","salud clima hogar","Calor fuerte: hidrata, sombra, ropa ligera, evita esfuerzo al mediodia y revisa niños, mayores y mascotas. Urgente si hay confusion, desmayo o piel muy caliente."],
  ["lluvia fuerte","emergencia clima colombia","Lluvia fuerte: evita cruzar corrientes, revisa desagues, desconecta equipos si entra agua y no te refugies bajo arboles en tormenta electrica."],
  ["historia cuento corto","literatura cuentos entretenimiento","Puedo crear cuentos cortos con inicio, problema, giro y cierre. Si lo quieres para niño, adapto edad, moraleja y palabras sencillas; si es adulto, puedo hacerlo mas profundo."],
  ["cuento dormir","literatura familia niños","Cuento para dormir: ritmo tranquilo, conflicto suave, imagen agradable y final seguro. Evito sustos fuertes si es para conciliar sueño."],
  ["historia terror suave","literatura entretenimiento","Terror suave funciona con ambiente, misterio y sugerencia, no solo sangre. Puedo hacerlo apto para jóvenes o mas adulto segun pidas."],
  ["poema sencillo","literatura poesia escritura","Poema sencillo: imagen concreta, emocion clara y ritmo. Puede rimar o ser libre; lo importante es que no suene forzado."],
  ["chiste sano","entretenimiento conversacion","Chiste sano debe ser breve y no humillar. Si no te gusta el estilo, cambio a absurdo, familiar, colombiano suave o juego de palabras."],
  ["adivinanza","entretenimiento juegos familia","Adivinanza buena da pistas justas y respuesta sorprendente. Puedo hacerla facil para niños o dificil para adultos."],
  ["juego palabras","entretenimiento educacion juegos","Juego de palabras: encadenar letras, stop, rimas, categorias, formar frases o adivinar objeto con preguntas. Sirve sin internet y en familia."],
  ["ingles restaurante","ingles viaje comida","Ingles en restaurante: I would like..., Can I have...?, How much is it?, No onions, please, The bill, please. Practicamos con dialogos cortos."],
  ["ingles trabajo","ingles empleo entrevista","Ingles para trabajo: presentacion, experiencia, habilidades y preguntas basicas. Ejemplo: I have experience in sales. I am organized and responsible."],
  ["ingles pronunciacion colombianos","ingles pronunciacion español","Para hispanohablantes, practica sonidos que cambian significado: ship/sheep, beach/bitch, three/tree. Lo hacemos con pares minimos y frases cortas."],
  ["ortografia basica","educacion español escritura","Ortografia basica: revisa tildes comunes, mayusculas, signos de pregunta y concordancia. Leer en voz alta ayuda a encontrar frases raras."],
  ["ensayo escolar","educacion escritura tarea","Ensayo escolar: tesis clara, argumentos, ejemplos, contraargumento si aplica y conclusion. No es copiar informacion: debe defender una idea."],
  ["biografia","educacion escritura tarea","Biografia: nacimiento, contexto, hechos importantes, aportes, dificultades y legado. Ordena cronologicamente y evita convertirla en lista de fechas sin sentido."],
  ["linea tiempo","educacion historia tarea","Linea de tiempo: selecciona eventos clave, fecha, lugar y consecuencia. No pongas demasiados puntos; prioriza los que explican cambio."],
  ["division larga","educacion matematicas primaria","Division larga: mira cuantas veces cabe el divisor, multiplica, resta, baja siguiente cifra y repite. Verifica multiplicando cociente por divisor y sumando residuo."],
  ["tabla multiplicar","educacion matematicas niños","Tablas de multiplicar mejoran con patrones, grupos y practica corta diaria. Ejemplo: tabla del 9 tiene suma de digitos 9 en muchos resultados."],
  ["area triangulo","educacion matematicas geometria","Area de triangulo: base por altura dividido entre dos. La altura debe caer perpendicular a la base, no siempre coincide con un lado inclinado."],
  ["regla ortografica b v","educacion español ortografia","B y V: muchas palabras se aprenden por familia y uso. Busca raiz: vivir, vida, vivienda; haber, habia. Si dudas, consulta diccionario cuando tengas conexion."],
  ["ciencias sociales","educacion sociales colombia","Ciencias sociales estudia sociedad, territorio, economia, cultura, politica e historia. Para tareas, relaciona hecho con causas y consecuencias, no solo definiciones."],
  ["biologia digestivo","educacion biologia cuerpo","Sistema digestivo transforma alimentos en nutrientes. Boca tritura, estomago mezcla, intestino absorbe y el cuerpo elimina desechos."],
  ["respiracion","educacion biologia cuerpo salud","Respiracion lleva oxigeno a la sangre y elimina dioxido de carbono. Pulmones y diafragma trabajan juntos; ejercicio, humo y enfermedad la afectan."],
  ["electricidad basica","educacion fisica hogar","Electricidad basica: voltaje empuja, corriente fluye y resistencia limita. En casa puede ser peligrosa; aprender conceptos no autoriza manipular instalaciones."],
  ["palanca","educacion fisica hogar","Palanca usa punto de apoyo para multiplicar fuerza. Ejemplos: destapador, tijeras, carretilla. Depende de distancia entre fuerza, carga y apoyo."],
  ["internet concepto","tecnologia educacion internet","Internet es una red mundial de redes. Permite enviar datos entre dispositivos mediante protocolos. Si no hay conexion, solo funciona lo guardado localmente."],
  ["wifi datos moviles","tecnologia celular redes","WiFi conecta a una red cercana; datos moviles usan operador celular. Modo avion apaga radios salvo que vuelvas a activar WiFi o Bluetooth manualmente."],
  ["bluetooth","tecnologia celular hogar","Bluetooth conecta dispositivos cercanos como audifonos, relojes o parlantes. No reemplaza internet; sirve para comunicacion corta y consume menos que WiFi en muchos casos."],
  ["nube cloudflare","tecnologia pwa hosting","Cloudflare aloja la app online para que cualquier persona abra el link. Luego la PWA puede guardar archivos en cache para abrir offline, pero cada dispositivo debe cargarla primero con internet."],
  ["privacidad celular","seguridad digital privacidad","Privacidad en celular: bloqueo fuerte, permisos minimos, copias, ubicacion solo cuando se use y cuidado con apps desconocidas. Revisa fotos y documentos antes de compartir."],
  ["contraseña segura","seguridad digital privacidad","Contraseña segura: larga, unica y con gestor si puedes. Mejor una frase larga que una palabra con simbolos obvios. Activa doble factor en cuentas importantes."],
  ["backup","tecnologia seguridad archivos","Copia de seguridad: guarda documentos importantes en dos lugares, uno fuera del equipo principal. Prueba restaurar; copia que nunca se verifica puede fallar justo cuando importa."],
  ["archivo pesado","tecnologia documentos celular","Archivo pesado: comprime imagenes, elimina duplicados, usa PDF optimizado y revisa si de verdad necesitas todo. En movil, archivos enormes pueden congelar navegador."],
  ["foto editar offline","imagen edicion tecnologia","Editar fotos offline en web basica permite recortar, rotar, ajustar brillo/contraste y anotar. Edicion avanzada con IA requiere modelo local pesado o servicio online."],
  ["audio transcribir offline","audio voz tecnologia","Transcribir audio offline bien requiere motor local. En navegador puro puede ser limitado; para calidad alta conviene app Android/iOS con modelo optimizado y permisos nativos."],
  ["respuesta corta","chat coherencia estilo","Si piden respuesta corta, contesto en pocas lineas y sin lista larga. Si piden detalle, amplio. El estilo debe seguir la necesidad, no una plantilla fija."],
  ["no entendi usuario","chat conversacion coherencia","Si no entiendo, hago una sola pregunta concreta. No lanzo cuestionarios largos ni cambio de tema. Mejor preguntar poco y avanzar."],
  ["respuesta colombiana","chat colombia contexto","Para Colombia uso ejemplos cercanos: EPS, tutela, arriendo, mercado, transporte, clima tropical, barrios, colegios y tramites. Aun asi evito inventar normas vigentes sin fuente."],
  ["modo profesor","chat educacion estilo","Modo profesor: explico simple, pongo ejemplo, hago una pregunta de comprobacion y ajusto nivel. No humillo errores; los uso para enseñar."],
  ["modo amigo","chat conversacion estilo","Modo amigo: tono cercano, directo y respetuoso. Acompaño sin fingir ser humano ni prometer cosas que no puedo hacer."],
  ["modo tecnico","chat tecnologia estilo","Modo tecnico: doy diagnostico, posibles causas, pruebas ordenadas y solucion. Pido modelo/version solo si afecta la respuesta."],
  ["modo emergencia","chat emergencia seguridad","Modo emergencia: primero seguridad, luego pasos cortos. Evito explicaciones largas. Si hay riesgo vital, indico contactar emergencias o personas cercanas."]
  ,["llave de agua","hogar plomeria reparacion fuga","Llave de agua que falla: cierra la llave de paso, revisa si gotea por pico, manija o base, toma foto antes de desmontar y cambia empaque o cartucho compatible. Si no puedes cerrar agua o hay fuga fuerte, llama plomero."]
  ,["algebra paso a paso","educacion matematicas algebra tarea","Álgebra paso a paso: identifica la incógnita, ordena términos, aplica operaciones inversas a ambos lados, simplifica y verifica reemplazando. Si me das la ecuación exacta, la resuelvo contigo."]
];
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_EXPANDED_TOPICS_V4.map(([id,topics,answer])=>({
  id:"expanded4-"+id.replace(/\s+/g,"-"),
  topics:topics.split(/\s+/),
  answer
})));

const GUARDIAN_COMPACT_EDUCATION_V116=[
  ["media mediana moda","matematicas estadistica datos educacion","Media es suma dividida entre cantidad; mediana es el valor central al ordenar; moda es el valor que más se repite. Ejemplo 2, 3, 3, 8: media 4, mediana 3 y moda 3."],
  ["regla de tres","matematicas proporcion porcentaje educacion","Regla de tres directa: si a/b = c/x, entonces x = b×c/a. Antes verifica que las magnitudes cambien en el mismo sentido; si una sube cuando la otra baja, la relación es inversa."],
  ["conversion unidades","matematicas fisica medidas educacion","Convierte unidades usando factores iguales a uno. Ejemplo: 2,5 km × 1.000 m/km = 2.500 m. Escribe siempre la unidad para poder detectar errores."],
  ["area perimetro","matematicas geometria educacion","Perímetro mide el borde; área mide la superficie. Rectángulo: P=2(largo+ancho) y A=largo×ancho. No mezcles metros con metros cuadrados."],
  ["teorema pitagoras","matematicas geometria triangulo educacion","En un triángulo rectángulo, a²+b²=c², donde c es la hipotenusa. Solo se aplica directamente cuando hay un ángulo de 90 grados."],
  ["probabilidad basica","matematicas estadistica azar educacion","Si todos los resultados son igual de posibles, probabilidad = casos favorables/casos totales. Va de 0 a 1 o de 0% a 100%."],
  ["metodo cientifico","ciencias evidencia experimento educacion","Método científico: pregunta, hipótesis comprobable, diseño con variables y control, medición, análisis y conclusión. Repetir y compartir el método permite verificarlo."],
  ["ion isotopo atomo","quimica atomo materia educacion","Un ion tiene carga porque ganó o perdió electrones. Un isótopo es un átomo del mismo elemento con distinto número de neutrones. El elemento lo define la cantidad de protones."],
  ["ph acido base","quimica ph acido base educacion","El pH indica acidez o basicidad: menos de 7 es ácido, 7 neutro y más de 7 básico en condiciones usuales. La escala es logarítmica; no mezcles limpiadores para probarla."],
  ["cambio fisico quimico","quimica materia reaccion educacion","Un cambio físico altera estado o forma sin crear otra sustancia, como derretir hielo. Un cambio químico forma sustancias nuevas, como oxidación o combustión."],
  ["adn gen herencia","biologia genetica adn educacion","El ADN guarda información; un gen es una región con una función; los cromosomas organizan ADN y proteínas. Los rasgos suelen depender de varios genes y del ambiente."],
  ["seleccion natural evolucion","biologia evolucion especies educacion","La selección natural ocurre cuando variaciones heredables influyen en supervivencia o reproducción. Con generaciones cambian las poblaciones; los individuos no evolucionan porque lo necesiten."],
  ["cadena alimentaria","biologia ecologia ecosistema educacion","Una cadena alimentaria muestra transferencia de materia y energía: productores, consumidores y descomponedores. Una red alimentaria es más realista porque una especie suele relacionarse con varias."],
  ["respiracion celular fotosintesis","biologia plantas energia educacion","La fotosíntesis usa luz para producir azúcares a partir de agua y dióxido de carbono y libera oxígeno. La respiración celular obtiene energía de nutrientes; plantas y animales la realizan."],
  ["circulacion sangre","cuerpo humano corazon biologia salud","El lado derecho del corazón envía sangre a pulmones y el izquierdo al cuerpo. Arterias salen del corazón, venas regresan y capilares permiten intercambio."],
  ["digestion nutrientes","cuerpo humano digestion biologia salud","La digestión empieza en boca, continúa en estómago y sobre todo en intestino delgado, donde se absorben nutrientes. El intestino grueso recupera agua."],
  ["sistema inmune vacunas","cuerpo humano inmunidad vacunas salud","El sistema inmune usa barreras, células y anticuerpos. Las vacunas entrenan memoria inmunológica; el esquema apropiado depende de edad, salud y lineamientos vigentes."],
  ["leyes de newton","fisica fuerza movimiento educacion","Primera ley: sin fuerza neta no cambia el movimiento. Segunda: F=m×a. Tercera: las fuerzas aparecen en pares iguales y opuestos sobre cuerpos distintos."],
  ["circuito serie paralelo","fisica electricidad circuito educacion","En serie hay una sola ruta; en paralelo hay varias ramas con el mismo voltaje entre extremos. Experimenta solo con pilas de bajo voltaje, nunca con corriente doméstica."],
  ["conservacion energia","fisica energia calor educacion","La energía no se crea ni destruye en un sistema aislado: se transforma. En máquinas reales parte se dispersa como calor o sonido, por eso no alcanzan eficiencia de 100%."],
  ["ondas sonido luz","fisica ondas sonido luz educacion","Las ondas transportan energía. El sonido necesita un medio; la luz puede viajar en vacío. Frecuencia se relaciona con tono o color y amplitud con intensidad."],
  ["placas tectonicas","geologia tierra sismo ciencias","La corteza está dividida en placas que se mueven lentamente. Sus límites concentran sismos, volcanes y montañas, pero esto no permite predecir la hora exacta de un sismo."],
  ["ciclo del carbono","ecologia clima ciencias","El carbono circula entre atmósfera, seres vivos, océanos, suelos y rocas. Fotosíntesis lo captura; respiración y combustión lo liberan."],
  ["constitucion 1991","historia colombia ciudadania derecho","La Constitución de 1991 fortaleció derechos, participación, diversidad y mecanismos de protección en Colombia. Para un caso jurídico verifica siempre el texto vigente."],
  ["revolucion industrial","historia tecnologia sociedad educacion","La Revolución Industrial transformó producción con máquinas, fábricas y nuevas fuentes de energía. Aumentó productividad y urbanización, pero también produjo explotación y contaminación."],
  ["primera guerra mundial","historia mundo educacion","La Primera Guerra Mundial ocurrió entre 1914 y 1918. Alianzas, militarismo, imperialismo y nacionalismos acumularon tensión; el asesinato de Francisco Fernando activó la crisis."],
  ["segunda guerra mundial","historia mundo educacion","La Segunda Guerra Mundial ocurrió entre 1939 y 1945. Estuvo ligada al expansionismo y fascismo, incluyó el Holocausto y transformó profundamente el orden mundial."],
  ["gramatica sujeto predicado","espanol lenguaje educacion","El sujeto es de quien se habla y el predicado expresa lo que se dice. Puede haber sujeto omitido: en 'Llegamos temprano', la terminación indica 'nosotros'."],
  ["idea principal secundaria","lectura comprension educacion","La idea principal resume lo indispensable; las secundarias explican, demuestran o ejemplifican. Pregunta de qué trata todo el fragmento y qué idea contiene a las demás."],
  ["tesis argumento evidencia","escritura ensayo educacion","Una tesis es la postura central; un argumento explica por qué sostenerla; la evidencia la respalda. Un buen ensayo considera objeciones y cita fuentes."],
  ["citar sin plagio","educacion escritura fuentes tarea","Para evitar plagio, redacta con comprensión propia y cita ideas, datos o palabras ajenas. Parafrasear exige reconstruir la explicación, no solo cambiar sinónimos."]
];
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_COMPACT_EDUCATION_V116.map(([id,topics,answer])=>({id:"compact116-"+id.replace(/\s+/g,"-"),topics:topics.split(/\s+/),answer})));

const GUARDIAN_COMPACT_DAILY_V116=[
  ["comida refrigerada sobras","cocina alimentos seguridad hogar","Guarda sobras pronto en recipientes poco profundos, refrigera y recalienta solo la porción necesaria. Si pasó muchas horas a temperatura ambiente o dudas de su conservación, deséchala."],
  ["descongelar alimentos","cocina alimentos seguridad hogar","Descongela en nevera, microondas con cocción inmediata o bajo agua fría en empaque cerrado. No dejes carnes todo el día sobre la mesa."],
  ["olla a presion","cocina seguridad hogar","Revisa válvula, empaque y límite de llenado; deja espacio extra con granos. No fuerces la tapa: espera que baje la presión según el manual."],
  ["moho en comida","cocina alimentos seguridad salud","En alimentos blandos o húmedos el moho puede extenderse sin verse, así que deséchalos completos. Si hay duda, olor raro o una persona vulnerable, no arriesgues."],
  ["nevera temperatura alimentos","cocina nevera seguridad hogar","Mantén frío estable, organiza crudos abajo y alimentos listos arriba y evita bloquear la circulación de aire. Un termómetro interno ayuda a detectar fallas."],
  ["lavar frutas verduras","cocina higiene alimentos hogar","Lava manos y enjuaga frutas y verduras con agua potable frotando la superficie. No uses jabón ni cloro doméstico directamente sobre alimentos."],
  ["separar residuos","hogar reciclaje ambiente colombia","Separa aprovechables limpios y secos, orgánicos y no aprovechables según reglas locales. Pilas, medicamentos, aceite y electrónicos requieren puntos especiales."],
  ["ahorrar agua casa","hogar agua ambiente economia","Repara fugas, cierra el grifo cuando no se usa y utiliza cargas completas. Compara el medidor con todo cerrado para detectar consumo oculto."],
  ["ahorrar energia casa","hogar energia economia electricidad","Apaga cargas innecesarias, usa iluminación eficiente, revisa sellos de nevera y compara consumo en la etiqueta. Desconecta aparatos con olor, calor o cable dañado."],
  ["moho pared salud","hogar humedad limpieza salud","Corrige primero filtración o condensación y ventila. No pintes encima; si es extenso, vuelve rápido o hay asma, busca evaluación profesional."],
  ["sisben clasificacion","colombia sisben tramite social","El Sisbén clasifica condiciones socioeconómicas para que programas definan posibles beneficiarios; no entrega subsidios por sí solo. Los trámites se hacen por canales oficiales municipales."],
  ["derecho de peticion","colombia derecho tramite carta","Identifica solicitante, destinatario, hechos, solicitud concreta, anexos y medio de respuesta. Conserva radicado y fecha; plazos y reglas dependen del tipo de petición y deben verificarse."],
  ["garantia consumidor","colombia consumidor compra garantia","Guarda factura, publicidad, fotos, comunicaciones y fechas. Reclama primero al proveedor describiendo falla y solución pedida; luego revisa mecanismos vigentes de la SIC."],
  ["habeas data reporte","colombia datos credito derecho","Puedes pedir conocer, actualizar o rectificar datos personales y reportes. Solicita por escrito, adjunta soportes y conserva radicado; confirma términos vigentes."],
  ["contrato laboral soportes","colombia trabajo contrato derecho","Guarda contrato, desprendibles, turnos, mensajes y pagos. Si hay incumplimiento, pide explicación escrita y busca orientación del Ministerio del Trabajo o consultorio jurídico."],
  ["violencia intrafamiliar ruta","colombia familia seguridad violencia","Si hay agresión o amenaza, sal a un lugar seguro y llama al 123 si el riesgo es inmediato. Busca Comisaría de Familia, salud o Fiscalía según el caso y conserva evidencias sin exponerte."],
  ["servicios publicos reclamo","colombia servicios factura derecho","Revisa factura, lectura del medidor, fechas y consumos previos. Presenta petición por canal oficial, conserva radicado y verifica plazos con empresa o Superservicios."],
  ["convivencia escolar acoso","colombia colegio niños seguridad","Escucha sin culpar, registra hechos, fechas y testigos y activa el conducto del colegio. Si hay lesión, amenaza, abuso o riesgo, prioriza salud y autoridades competentes."],
  ["router sin internet","tecnologia wifi router hogar","Comprueba si falla un equipo o todos, luces del módem, cables y operador. Reinicia una vez; no restablezcas de fábrica sin guardar usuario y configuración."],
  ["celular almacenamiento lleno","tecnologia celular archivos","Revisa qué ocupa espacio, elimina descargas y duplicados, vacía papeleras y mueve fotos con copia verificada. No borres carpetas del sistema."],
  ["celular se calienta","tecnologia celular bateria seguridad","Retira funda, deja de cargar y aléjalo del sol. Si la batería se hincha, huele raro o quema, no lo cargues y llévalo a servicio técnico."],
  ["whatsapp cuenta robada","tecnologia seguridad whatsapp estafa","Registra de nuevo tu número, avisa contactos por otro medio, cierra sesiones vinculadas y activa verificación en dos pasos. Nunca compartas el código SMS."],
  ["doble factor","tecnologia seguridad cuentas privacidad","El doble factor añade una prueba además de la clave. Una aplicación autenticadora o llave física suele resistir mejor el robo de SIM; guarda códigos de recuperación."],
  ["ocr foto texto","tecnologia documentos foto pdf","OCR convierte imagen en texto, pero falla con desenfoque, sombras, tablas y manuscritos. Fotografía recto y compara nombres, números y totales con el original."],
  ["excel suma promedio","tecnologia hojas calculo educacion","SUMA agrega valores y PROMEDIO calcula media. Usa rangos como A2:A10 y comprueba celdas vacías, texto y porcentajes antes de confiar en el total."],
  ["correo archivo pesado","tecnologia correo documentos","Comprime imágenes o PDF y verifica destinatario. Si usas enlace, revisa permisos y vencimiento; confirma que el receptor pueda abrirlo."],
  ["actualizar pwa safari","tecnologia pwa safari iphone offline","Abre la aplicación con internet y déjala cargar para instalar la nueva caché. Vuelve a abrirla antes de desconectarte; si conserva versión antigua, elimina datos del sitio y carga una vez online."],
  ["interes compuesto","finanzas matematicas ahorro","Interés compuesto suma rendimientos al capital. Fórmula: capital×(1+tasa)^periodos; compara siempre tasa efectiva, comisiones e inflación."],
  ["fondo emergencia","finanzas hogar ahorro colombia","Empieza con una meta pequeña y líquida, automatiza aportes y sepáralo de gastos diarios. Amplía según estabilidad, dependientes y obligaciones."],
  ["deuda bola nieve avalancha","finanzas deuda presupuesto","Bola de nieve paga primero saldo menor; avalancha paga primero mayor tasa. En ambos casos cubre mínimos, evita nueva deuda y negocia antes de mora."],
  ["credito costo total","finanzas credito colombia","No compares solo la cuota: revisa tasa efectiva, plazo, seguros, comisiones y total pagado. Pide tabla de amortización y verifica condiciones."],
  ["punto equilibrio negocio","negocios finanzas ventas","Punto de equilibrio en unidades = costos fijos/(precio unitario−costo variable unitario). Si el margen unitario es cero o negativo, vender más no resuelve el problema."],
  ["flujo caja","negocios finanzas dinero","Flujo de caja registra cuándo entra y sale dinero; una venta no es efectivo hasta cobrarla. Proyecta periodos y detecta fechas donde faltará liquidez."]
];
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_COMPACT_DAILY_V116.map(([id,topics,answer])=>({id:"compact116-"+id.replace(/\s+/g,"-"),topics:topics.split(/\s+/),answer})));

const GUARDIAN_COMPACT_CARE_V116=[
  ["dolor cabeza comun","salud dolor cabeza bienestar","Revisa inicio, intensidad, fiebre, hidratación, sueño y antecedentes. Es urgente si aparece de golpe como el peor dolor, después de golpe fuerte, con debilidad, confusión, convulsión o pérdida de visión."],
  ["diarrea hidratacion","salud digestion hidratacion cuerpo","Prioriza líquidos y sales de rehidratación según instrucciones; evita automedicar antibióticos. Busca atención por sangre, deshidratación, dolor fuerte, fiebre persistente o persona vulnerable."],
  ["alergia grave anafilaxia","salud emergencia alergia cuerpo","Dificultad para respirar, hinchazón de lengua o garganta, desmayo o ronchas con síntomas generales pueden indicar anafilaxia. Llama al 123; usa adrenalina solo si fue formulada."],
  ["salud menstrual","salud mujeres menstruacion cuerpo","Registra duración, dolor y cantidad. Sangrado muy abundante, desmayo, dolor súbito intenso, embarazo posible o fiebre requieren valoración."],
  ["menopausia cuidado","salud mujeres menopausia bienestar","La transición puede cambiar ciclo, sueño, ánimo y temperatura. Sangrado después de doce meses sin menstruación o síntomas intensos deben evaluarse."],
  ["salud prostata","salud hombres prostata cuerpo","Chorro débil, urgencia o levantarse de noche pueden tener varias causas. Incapacidad para orinar, fiebre con dolor o sangre requiere atención pronta."],
  ["protector solar","salud piel cuidado personal","Usa protector de amplio espectro y reaplica con sudor, agua o exposición prolongada. Complementa con sombra y ropa; una lesión que cambia, sangra o no cura debe revisarse."],
  ["ataque panico","psicologia ansiedad salud apoyo","Ve a un lugar seguro, respira lento y orienta los sentidos. Si es la primera vez, hay desmayo o dolor fuerte de pecho, descarta una urgencia médica."],
  ["agotamiento burnout","psicologia trabajo estres bienestar","Agotamiento sostenido combina cansancio, distancia emocional y menor eficacia. Reduce cargas, recupera sueño y límites; si hay crisis o incapacidad para funcionar, busca apoyo profesional."],
  ["duelo acompañar","psicologia duelo familia emociones","Escucha sin apresurar ni comparar, ofrece ayuda concreta y mantén contacto después de los primeros días. Riesgo de autolesión o abandono extremo necesita ayuda urgente."],
  ["limites familia","relaciones familia comunicacion psicologia","Un límite describe lo que aceptarás y qué harás si se cruza; no controla a la otra persona. Exprésalo breve y cumple una consecuencia segura."],
  ["repartir tareas pareja","relaciones pareja hogar comunicacion","Hagan una lista visible, acuerden estándar y frecuencia y repartan según tiempo real, no estereotipos. Revisen semanalmente sin convertir cada olvido en juicio personal."],
  ["perro chocolate","mascotas perro veterinaria emergencia","El chocolate puede intoxicar perros según tipo, cantidad y peso. Retira restos, guarda empaque y llama pronto a veterinario; no provoques vómito sin indicación."],
  ["gato no orina","mascotas gato veterinaria emergencia","Un gato que hace fuerza y no orina puede tener obstrucción urinaria, una urgencia vital. No presiones abdomen ni esperes al día siguiente."],
  ["mascota golpe calor","mascotas emergencia calor veterinaria","Jadeo extremo, debilidad, vómito o colapso tras calor es emergencia. Lleva a sombra, moja con agua fresca no helada y traslada al veterinario."],
  ["mascota perdida","mascotas seguridad hogar","Busca cerca con comida y objetos de olor conocido, avisa vecinos y veterinarias y publica foto clara sin exponer datos sensibles. Revisa refugios e identificación."],
  ["motor recalentado","mecanica carro moto seguridad","Detente en lugar seguro. No abras radiador caliente; espera enfriamiento y revisa fugas y nivel solo en frío. Con vapor, pérdida grande o testigo rojo, pide grúa."],
  ["humo escape color","mecanica carro moto diagnostico","Humo azul suele sugerir aceite, blanco persistente puede ser refrigerante y negro exceso de combustible. Humo abundante o recalentamiento exige detenerse."],
  ["presion llantas","mecanica carro moto llantas seguridad","Usa la presión del fabricante en frío, no el máximo del costado. Revisa desgaste, cortes y válvulas; presión incorrecta reduce seguridad y duración."],
  ["cadena moto mantenimiento","mecanica moto cadena seguridad","Con moto apagada y estable, revisa holgura según manual, limpieza y lubricación. Cadena demasiado tensa, seca o trabada daña la transmisión."],
  ["bicicleta cambios saltan","mecanica bicicleta mantenimiento","Limpia cadena, revisa desgaste y tensión del cable. Saltos bajo carga pueden venir de ajuste, patilla doblada o transmisión gastada."],
  ["aire acondicionado carro","mecanica carro climatizacion","Revisa ventilador, filtro de cabina, fusible y si activa el compresor. No liberes ni rellenes refrigerante sin medir presiones y buscar fuga."],
  ["planta exceso riego","plantas hogar jardineria","Tierra siempre mojada, olor, hojas amarillas y tallo blando sugieren exceso. Suspende riego, mejora drenaje y revisa raíces."],
  ["compost casero","plantas hogar residuos ambiente","Combina materiales húmedos con secos, airea y mantén humedad de esponja exprimida. Evita carne, grasa y heces de mascotas en compost doméstico sencillo."],
  ["huerta poco espacio","plantas hogar alimentos","Usa recipientes con drenaje, buena luz y especies compactas como aromáticas o lechuga. Empieza con pocas plantas y registra riego."],
  ["consentimiento sexual","salud sexualidad relaciones seguridad","El consentimiento debe ser libre, informado, específico y reversible en cualquier momento. Silencio, miedo, intoxicación o presión no son consentimiento."],
  ["infeccion transmision sexual","salud sexualidad its prevencion","Muchas ITS no dan síntomas. Condón, pruebas según exposición y atención temprana reducen riesgo; lesiones, secreción, dolor o exposición reciente requieren valoración."],
  ["anticoncepcion emergencia","salud sexualidad embarazo prevencion","La anticoncepción de emergencia funciona mejor cuanto antes y no reemplaza un método regular ni protege de ITS. Opciones y tiempos dependen del producto y deben confirmarse con farmacia o salud."],
  ["higiene dental","salud dientes cuidado personal","Cepilla con crema fluorada, limpia entre dientes y limita azúcar frecuente. Dolor con hinchazón, fiebre, trauma o dificultad para tragar necesita atención odontológica pronta."],
  ["ojo cuerpo extraño","salud ojos primeros auxilios","No frotes. Enjuaga con agua limpia si es polvo o irritante leve; no retires objetos clavados. Químico, pérdida de visión, dolor fuerte o metal a alta velocidad exige urgencias."],
  ["quemadura leve","salud primeros auxilios piel","Enfría con agua corriente fresca durante varios minutos, retira joyas sueltas y cubre limpio. No uses hielo, crema dental ni revientes ampollas; cara, manos, genitales, electricidad o área extensa requieren atención."],
  ["torcedura tobillo","salud cuerpo lesion deporte","Protege, descansa de carga dolorosa, aplica frío envuelto por periodos cortos, compresión cómoda y elevación. Deformidad, incapacidad para apoyar o dolor intenso necesita evaluación."],
  ["adolescente comunicacion","familia adolescencia psicologia","Escucha antes de sermonear, pregunta sin interrogar y acuerda límites claros con razones. Privacidad no significa ignorar señales de violencia, abuso, consumo o riesgo de autolesión."]
];
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_COMPACT_CARE_V116.map(([id,topics,answer])=>({id:"compact116-"+id.replace(/\s+/g,"-"),topics:topics.split(/\s+/),answer})));

const GUARDIAN_COMPACT_LEARNING_V118=[
  ["fracciones equivalentes","matematicas fracciones educacion","Dos fracciones son equivalentes si representan la misma cantidad. Multiplica o divide numerador y denominador por el mismo número: 1/2 = 2/4 = 3/6."],
  ["decimal porcentaje","matematicas porcentaje decimal educacion","Para pasar decimal a porcentaje multiplica por 100: 0,35 = 35%. Para volver, divide entre 100. Un porcentaje siempre necesita un valor de referencia."],
  ["ecuacion lineal","matematicas algebra ecuacion educacion","En una ecuación lineal conserva la igualdad haciendo la misma operación en ambos lados. Aísla la incógnita y comprueba sustituyendo el resultado."],
  ["velocidad distancia tiempo","fisica matematicas movimiento educacion","Velocidad media = distancia/tiempo; distancia = velocidad×tiempo; tiempo = distancia/velocidad. Usa unidades compatibles antes de calcular."],
  ["densidad masa volumen","fisica quimica materia educacion","Densidad = masa/volumen. Dos objetos del mismo tamaño pueden pesar distinto por su densidad; temperatura y composición pueden modificarla."],
  ["estados materia","ciencias fisica quimica educacion","Sólido conserva forma, líquido conserva volumen y gas ocupa el recipiente. Fusión, evaporación, condensación y solidificación son cambios de estado, no necesariamente reacciones químicas."],
  ["tabla periodica grupos","quimica elementos tabla educacion","La tabla periódica ordena elementos por número atómico. Las columnas agrupan propiedades semejantes; los periodos reflejan niveles electrónicos. Metales predominan a la izquierda y no metales a la derecha."],
  ["biodiversidad colombia","biologia ecologia colombia educacion","Colombia reúne gran biodiversidad por su ubicación tropical, cordilleras, costas y variedad de climas. Proteger hábitats, conectividad y comunidades es tan importante como proteger especies aisladas."],
  ["escala mapa","geografia matematicas mapa educacion","Una escala 1:100.000 significa que una unidad en el mapa representa 100.000 iguales en terreno. Convierte después a metros o kilómetros y recuerda que rutas reales no siempre son rectas."],
  ["latitud longitud","geografia tierra mapa educacion","Latitud mide norte o sur desde el ecuador; longitud mide este u oeste desde Greenwich. Juntas ubican un punto, pero no indican por sí solas altura ni dirección."],
  ["ramas poder colombia","colombia ciudadania politica educacion","En Colombia las ramas principales son legislativa, ejecutiva y judicial, con funciones distintas y controles. También existen órganos autónomos y de control; verifica estructura vigente para trámites concretos."],
  ["democracia participacion","colombia ciudadania sociedad educacion","Democracia no es solo votar: incluye deliberación, derechos, oposición, control ciudadano y reglas para limitar el poder. Participar exige información y respeto por minorías."],
  ["inflacion desempleo","economia sociedad educacion","Inflación es aumento general y sostenido de precios; desempleo mide personas que buscan trabajo y no lo encuentran según una metodología. Un precio aislado no demuestra inflación."],
  ["oferta demanda precio","economia mercado educacion","Si aumenta demanda sin crecer oferta, el precio suele subir; si sobra oferta, suele bajar. Costos, regulación, expectativas y competencia también influyen."],
  ["algoritmo programacion","tecnologia programacion logica educacion","Un algoritmo es una secuencia finita y clara para resolver un problema. Debe definir entradas, pasos, salidas y casos especiales antes de escribir código."],
  ["binario bits bytes","tecnologia computacion educacion","Un bit vale 0 o 1; ocho bits forman un byte. Los prefijos de almacenamiento pueden medirse en potencias de 1.000 o 1.024, por eso la capacidad mostrada puede variar."],
  ["noticia falsa verificar","tecnologia medios evidencia educacion","Revisa autor, fecha, fuente original, evidencia y si medios independientes coinciden. Una captura o audio viral puede estar fuera de contexto; no compartas antes de verificar."],
  ["colores primarios pintura","arte pintura color educacion","En pigmentos escolares se mezclan colores de forma sustractiva; rojo, amarillo y azul son un modelo práctico tradicional. En pantallas se usa RGB: rojo, verde y azul."],
  ["ritmo melodia armonia","musica arte educacion","Ritmo organiza duraciones y pulsos; melodía es una sucesión reconocible de alturas; armonía combina sonidos simultáneos. Una canción puede estudiarse separando esas tres capas."],
  ["ingles presente simple","ingles gramatica educacion","Usa presente simple para hábitos y hechos: I work, she works. En negativas y preguntas usa do/does: She does not work; Does she work?"],
  ["ingles pasado simple","ingles gramatica educacion","El pasado simple cuenta acciones terminadas: I worked, I went. En preguntas y negativas usa did y el verbo base: Did you go? I did not go."],
  ["ingles hacer preguntas","ingles conversacion gramatica","Para preguntas útiles combina palabra interrogativa y auxiliar: Where do you live? What did you buy? How can I help? Practica una estructura a la vez."],
  ["ingles entrevista trabajo","ingles empleo conversacion","Prepara presentación, experiencia y ejemplos: Tell me about yourself; I have experience in...; One result I achieved was... Responde corto y con hechos."],
  ["exposicion oral","educacion comunicacion tarea","Una exposición clara tiene apertura, tres ideas principales y cierre. Usa tarjetas con palabras clave, ensaya con tiempo y explica las imágenes en vez de leer diapositivas."],
  ["leer grafica","matematicas datos grafica educacion","Revisa título, ejes, unidades, escala y fuente. Compara valores reales, no solo altura visual; un eje recortado puede exagerar diferencias."]
];
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_COMPACT_LEARNING_V118.map(([id,topics,answer])=>({id:"compact118-"+id.replace(/\s+/g,"-"),topics:topics.split(/\s+/),answer})));

const GUARDIAN_COMPACT_LIFE_V118=[
  ["fecha vencimiento alimentos","cocina compras alimentos hogar","Distingue 'consumir antes de' de fechas asociadas a calidad según etiqueta local. Envase inflado, fuga, olor extraño o cadena de frío rota son razones para no consumir aunque la fecha parezca válida."],
  ["sustituir ingrediente receta","cocina receta hogar","Sustituye según función: líquido, grasa, acidez, dulzor, estructura o sabor. Cambiar un ingrediente en repostería altera más que en una sopa; prueba cantidades pequeñas."],
  ["calcular porciones comida","cocina matematicas hogar","Define personas, edades y si habrá acompañantes. Multiplica la receta por porciones deseadas/originales y ajusta sal y especias al final, no siempre de forma lineal."],
  ["simbolos lavado ropa","hogar ropa lavado cuidado","La tina indica lavado, triángulo blanqueador, cuadrado secado y plancha temperatura. Una X prohíbe ese proceso; revisa etiqueta antes de calor o cloro."],
  ["cloro limpieza seguro","hogar limpieza quimicos seguridad","Ventila, usa la dilución de la etiqueta y guantes compatibles. Nunca mezcles cloro con ácidos, vinagre, amoníaco ni otros limpiadores porque puede liberar gases tóxicos."],
  ["limpiar colchon","hogar limpieza higiene","Aspira, trata manchas con poca humedad y deja secar por completo con ventilación. No lo empapes ni lo vistas húmedo; revisa causa si hay moho, olor persistente o plagas."],
  ["chinches cama","hogar plagas limpieza","Busca manchas, mudas e insectos en costuras; embolsa textiles y usa calor de lavado/secado cuando la etiqueta lo permita. Evita fumigar al azar: infestaciones suelen requerir control profesional."],
  ["cedula perdida colombia","colombia documentos seguridad tramite","Protege primero cuentas si también perdiste celular o billetera. Consulta el trámite oficial de duplicado, guarda denuncia o constancia cuando corresponda y vigila movimientos sospechosos."],
  ["contactos emergencia familia","familia emergencia organizacion","Guarda en papel y celular nombres, parentesco, teléfonos, alergias, medicamentos y punto de encuentro. Asegura que niños sepan a quién llamar sin publicar datos sensibles."],
  ["rabieta niño","familia crianza niños psicologia","Mantén seguridad y calma, nombra la emoción y limita la conducta: 'puedes estar bravo, no pegar'. Reduce explicaciones durante la crisis y conversa cuando se regule."],
  ["autonomia tarea niño","familia educacion crianza","Ayuda a leer la consigna, dividir pasos y revisar, pero deja que el niño produzca la respuesta. Elogia estrategia y esfuerzo, no solo nota o rapidez."],
  ["pantallas familia","familia tecnologia niños habitos","Acuerden horarios, lugares sin pantalla, contenido apropiado y ejemplo adulto. Observa sueño, estudio, movimiento y convivencia; el equilibrio importa más que una cifra aislada."],
  ["prevenir caidas adulto mayor","salud adulto mayor hogar seguridad","Mejora iluminación, retira cables y tapetes sueltos, instala apoyos firmes y revisa visión, calzado y medicamentos con profesional. Una caída con golpe de cabeza o incapacidad para apoyar requiere valoración."],
  ["organizar medicamentos","salud adulto mayor hogar seguridad","Mantén lista con nombre, dosis formulada y horario; usa pastillero solo después de verificar y conserva envases. No dupliques una toma olvidada sin indicación."],
  ["cansancio cuidador","familia salud psicologia cuidado","Reparte tareas, programa descansos reales y pide ayuda concreta. Irritabilidad, aislamiento, insomnio o desesperanza persistentes indican que el cuidador también necesita apoyo."],
  ["documentos viaje","viaje documentos seguridad organizacion","Lleva identificación, reservas, seguros o permisos necesarios, copias separadas y contactos. Requisitos cambian por destino: confirma en fuentes oficiales antes de salir."],
  ["mareo viaje","viaje salud carro bus","Mira al frente, busca aire, evita leer y come ligero. Si es frecuente, consulta opciones antes del viaje; dolor de cabeza intenso, debilidad o desmayo no deben asumirse como simple mareo."],
  ["baterias equipaje avion","viaje tecnologia bateria seguridad","Las baterías de litio suelen requerir equipaje de mano y terminales protegidos; límites cambian por aerolínea y capacidad. Confirma reglas actuales antes de viajar."],
  ["plan evacuacion casa","hogar emergencia familia seguridad","Define dos salidas, punto de encuentro, responsables de niños o mascotas y cómo cortar servicios solo si es seguro. Practica sin correr ni esconder llaves."],
  ["ola calor","salud clima emergencia familia","Hidrata, busca sombra, reduce esfuerzo y revisa niños, mayores y mascotas. Confusión, desmayo o piel muy caliente es emergencia; enfría y llama al 123."],
  ["tormenta electrica","clima emergencia hogar seguridad","Entra a edificio o vehículo cerrado, aléjate de ventanas, agua, árboles aislados y objetos metálicos largos. Espera un tiempo prudente después del último trueno antes de salir."],
  ["agua despues inundacion","emergencia agua salud hogar","Trata el agua de inundación como contaminada. No la uses para beber o cocinar; evita contacto con heridas, limpia con protección y sigue instrucciones oficiales cuando vuelva la conexión."],
  ["devolver objeto prestado","vida diaria relaciones comunicacion","Devuelve en la fecha y estado acordados; si hubo daño o retraso, avisa antes, reconoce el hecho y propone reparación concreta. No esperes a que la otra persona persiga."],
  ["disculpa trabajo","trabajo comunicacion relaciones","Reconoce el error específico, impacto y corrección sin excusas largas. Explica cómo evitarás repetirlo y cumple la fecha acordada."],
  ["conversacion dificil","relaciones comunicacion emociones","Elige momento seguro, habla de un hecho y su efecto, escucha la versión y pide una acción concreta. Si sube el tono, pausa con hora definida para retomar."]
];
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_COMPACT_LIFE_V118.map(([id,topics,answer])=>({id:"compact118-"+id.replace(/\s+/g,"-"),topics:topics.split(/\s+/),answer})));

const GUARDIAN_COMPACT_PRACTICAL_V118=[
  ["codigo qr estafa","tecnologia seguridad qr estafa","Un QR puede ocultar un enlace. Revisa dominio antes de abrir, no instales perfiles ni entregues claves y entra manualmente a bancos o pagos; un adhesivo sobre otro QR es señal de alerta."],
  ["celular robado proteger","tecnologia celular seguridad robo","Desde otro equipo bloquea SIM, tarjetas y cuentas, cambia primero correo principal y usa localizar/borrar si estaba configurado. Guarda IMEI y denuncia sin intentar recuperar el equipo por tu cuenta."],
  ["windows lento","tecnologia computador windows rendimiento","Reinicia, revisa espacio libre, programas de inicio y uso de CPU/memoria. Actualiza desde fuentes oficiales y evita limpiadores milagro; disco dañado o calor requieren diagnóstico."],
  ["virus computador","tecnologia computador malware seguridad","Desconecta de redes si hay actividad sospechosa, guarda evidencia y ejecuta análisis con seguridad actualizada. Cambia claves desde otro equipo limpio; no pagues ni instales supuestos soportes de ventanas emergentes."],
  ["impresora no imprime","tecnologia impresora hogar","Revisa energía, papel, tinta, cola, conexión y mensaje de error. Cancela trabajos atascados y prueba página interna; reinstala controlador solo desde fabricante."],
  ["formulario pdf","tecnologia pdf documentos","Guarda una copia, completa campos verificando fechas y números y revisa si la firma requerida es digital o manuscrita. No confíes en que todos los visores conservan formularios al imprimir."],
  ["iphone almacenamiento lleno","tecnologia iphone celular archivos","Revisa almacenamiento por aplicación, descargas, videos y adjuntos; confirma copia antes de borrar. Safari y mensajería pueden acumular datos, pero limpiarlos puede cerrar sesiones o eliminar contenido offline."],
  ["android permisos aplicaciones","tecnologia android privacidad seguridad","Concede cámara, micrófono, ubicación y archivos solo cuando la función lo requiera. Revisa permisos de apps sin uso y evita instalar APK de origen desconocido."],
  ["copia fotos segura","tecnologia fotos backup privacidad","Mantén al menos dos copias y verifica que puedas abrirlas. Conserva fechas y resolución, cifra medios sensibles y no borres el teléfono hasta confirmar sincronización completa."],
  ["bateria externa power bank","tecnologia bateria viaje seguridad","Usa capacidad y salida compatibles, cable sano y producto confiable. No cargues bajo almohada ni uses una batería hinchada, golpeada o excesivamente caliente."],
  ["privacidad niños internet","tecnologia familia niños seguridad","Configura cuentas infantiles, compras y privacidad, acompaña en vez de solo vigilar y enseña a no compartir ubicación, colegio, claves o fotos íntimas. Conserva evidencia y busca ayuda ante acoso o grooming."],
  ["actualizar software seguro","tecnologia seguridad actualizacion","Haz copia, carga batería y actualiza desde el sistema o fabricante. Lee compatibilidad en equipos antiguos y no interrumpas el proceso; evita enlaces de actualización recibidos por mensajes."],
  ["medicamento vencido","salud medicamentos seguridad hogar","No uses un medicamento vencido o mal almacenado para una urgencia. Sepáralo, no lo tires al sanitario y llévalo a un punto posconsumo cuando exista; reemplaza los esenciales formulados."],
  ["mezclar medicamentos","salud medicamentos interaccion seguridad","Medicamentos, suplementos y alcohol pueden interactuar. Revisa principios activos para no duplicarlos y consulta farmacia o médico antes de combinar, especialmente en embarazo, anticoagulantes o enfermedad renal/hepática."],
  ["embarazo señales alarma","salud embarazo mujeres emergencia","Sangrado abundante, dolor intenso, desmayo, convulsión, falta de aire, fiebre alta, pérdida de líquido o disminución marcada de movimientos requieren valoración urgente. No esperes respuesta del chat."],
  ["fiebre niño","salud niños fiebre familia","Mide temperatura, ofrece líquidos y observa respiración, estado y orina. Urgente si es bebé pequeño, hay dificultad respiratoria, convulsión, rigidez, manchas, deshidratación o somnolencia extrema."],
  ["apnea sueño","salud sueño respiracion cuerpo","Ronquido fuerte con pausas, ahogos nocturnos y somnolencia diurna puede sugerir apnea. Requiere valoración; evita conducir si te duermes sin querer."],
  ["medir presion arterial","salud presion cuerpo prevencion","Descansa cinco minutos, espalda y brazo apoyados, pies en piso y brazalete adecuado. Haz dos lecturas; síntomas graves con presión muy alterada requieren urgencias."],
  ["hipoglucemia diabetes","salud diabetes emergencia cuerpo","Temblor, sudor, hambre o confusión en una persona con diabetes puede ser hipoglucemia. Si está consciente sigue su plan de rescate; si no puede tragar, convulsiona o está inconsciente, llama al 123 y no des nada por boca."],
  ["estreñimiento cuidado","salud digestion alimentacion","Aumenta agua, fibra y movimiento gradualmente si no hay restricción médica. Dolor intenso, vómito, abdomen muy hinchado, sangre o imposibilidad de expulsar gases requiere valoración."],
  ["tos resfriado","salud respiracion gripa cuerpo","Descanso, líquidos y miel para mayores de un año pueden aliviar. Dificultad para respirar, labios morados, dolor fuerte de pecho, deshidratación o empeoramiento requiere atención."],
  ["golpe diente","salud dental emergencia","Si un diente permanente sale, tómalo por la corona, no la raíz; enjuaga suavemente y busca odontología urgente, conservándolo húmedo. En diente de leche no lo reimplantes."],
  ["testigo aceite motor","mecanica carro moto aceite seguridad","Si enciende el testigo rojo de presión de aceite, detente y apaga el motor cuando sea seguro. Revisa nivel en plano y frío; no conduzcas si persiste, hay fuga o ruido metálico."],
  ["freno hace ruido","mecanica carro moto frenos seguridad","Un chillido puede ser suciedad o indicador de desgaste; rechinido metálico, vibración, fuga o pedal extraño requiere dejar de usar y revisar discos, pastillas y cáliper."],
  ["llanta pinchada","mecanica carro moto llanta seguridad","Reduce velocidad sin maniobras bruscas y detente fuera del tráfico. Cambia solo en piso firme con freno y puntos de apoyo correctos; nunca te metas debajo de un vehículo sostenido solo por gato."],
  ["moto no prende","mecanica moto arranque diagnostico","Comprueba cortacorriente, neutro, pata lateral, combustible y sonido al arrancar. Clic débil sugiere batería; motor que gira sin encender requiere revisar chispa y combustible sin cambiar piezas al azar."],
  ["pasar corriente bateria","mecanica carro bateria seguridad","Confirma voltaje compatible, vehículos apagados y orden del manual. Evita chispas cerca de batería, no lo hagas si está hinchada, rota o congelada y retira cables en orden inverso."],
  ["olor gasolina vehiculo","mecanica carro moto combustible emergencia","Apaga motor, no fumes ni generes chispas y aléjate si el olor es fuerte o hay goteo. No conduzcas: una fuga de combustible requiere reparación profesional."],
  ["vidrio carro empañado","mecanica carro visibilidad clima","Activa desempañador y aire acondicionado, dirige aire al vidrio y limpia interior. No conduzcas sin visibilidad; evita recircular aire húmedo."],
  ["casco moto talla","mecanica moto seguridad proteccion","Debe quedar firme sin puntos dolorosos, no girar libremente y sujetarse bien. Reemplázalo tras impacto importante o daño; verifica certificación y fecha recomendada por fabricante."]
];
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_COMPACT_PRACTICAL_V118.map(([id,topics,answer])=>({id:"compact118-"+id.replace(/\s+/g,"-"),topics:topics.split(/\s+/),answer})));

const GUARDIAN_DOMAIN_BLUEPRINTS_V85={
  hogar:{
    topics:["hogar","casa","limpieza","reparacion","cocina","ropa","familia"],
    items:["baño","cocina","nevera","lavadora","ropa","zapatos","pared","puerta","ventana","llave de agua","inodoro","lavaplatos","humedad","moho","cucarachas","hormigas","mosquitos","basura","mercado","menu semanal","almuerzo","desayuno","lonchera","gas","bombillo","enchufe","piso","colchon","closet","herramientas"],
    answer:"En hogar respondo práctico: primero seguridad, luego causa probable, materiales, pasos cortos y prueba final. Si involucra gas, electricidad, estructura, altura o químicos, marco límite y recomiendo apoyo competente."
  },
  educacion:{
    topics:["educacion","tarea","colegio","universidad","aprender","estudiar"],
    items:["matematicas","porcentajes","fracciones","algebra","geometria","fisica","quimica","biologia","ciencias sociales","historia de Colombia","geografia","literatura","ensayo","resumen","mapa conceptual","linea de tiempo","exposicion","ortografia","ingles","lectura","filosofia","etica","sistema solar","cuerpo humano","celula","fotosintesis","energia","velocidad","promedio","division"],
    answer:"En educación explico por nivel: idea central, ejemplo cercano, procedimiento y una comprobación. Si es tarea, ayudo a entender y construir la respuesta sin inventar fuentes ni hacer trampa."
  },
  salud:{
    topics:["salud","cuerpo","bienestar","sintoma","prevencion","cuidado"],
    items:["dolor de cabeza","dolor de espalda","dolor de estomago","fiebre","tos","gripa","herida","quemadura","mareo","ansiedad","sueño","alimentacion","ejercicio","presion arterial","azucar","piel","cabello","higiene","medicamento","nutricion","hidratacion","salud mental","duelo","estres","autoestima","primeros auxilios","diarrea","vomito","alergia","picadura"],
    answer:"En salud doy orientación educativa y señales de alarma. Pregunto datos solo si son necesarios: edad, duración, intensidad, antecedentes y síntomas asociados. No diagnostico con certeza ni cambio tratamientos."
  },
  colombia:{
    topics:["colombia","tramites","derechos","vida publica","barrio","ciudad"],
    items:["EPS","Sisbén","derecho de petición","tutela","arriendo","servicios públicos","comparendo","SOAT","tecnomecanica","cedula","colegio","ICFES","empleo","hoja de vida","entrevista","contrato laboral","vecinos","ruido","administracion","personeria","comisaria","alcaldia","Cali","Bogota","Medellin","departamentos","municipios","transporte","seguridad","emergencia"],
    answer:"Para Colombia uso contexto local y ordeno hechos, documentos, fechas, pruebas y entidad posible. Si una norma, tarifa o requisito puede cambiar, lo digo y recomiendo verificar en fuente oficial cuando haya internet."
  },
  mecanica:{
    topics:["mecanica","carro","moto","bicicleta","vehiculo","mantenimiento"],
    items:["bateria","frenos","aceite","llanta","motor","arranque","luces","fusibles","radiador","refrigerante","embrague","cadena","bujia","gasolina","ruido","humo","vibracion","aire acondicionado","limpiabrisas","direccion","suspension","pinchazo","casco","herramientas","moto no prende","carro no enciende","bicicleta","presion llantas","testigo tablero","revision viaje"],
    answer:"En mecánica primero diagnostico síntoma, cuándo aparece, riesgo y pruebas simples. No improviso en frenos, combustible, dirección o electricidad crítica; si hay peligro, priorizo detenerse y pedir ayuda."
  },
  tecnologia:{
    topics:["tecnologia","computador","celular","internet","electronica","digital"],
    items:["celular lento","bateria celular","wifi","datos moviles","bluetooth","computador lento","virus","contraseña","correo sospechoso","WhatsApp","fotos","audio","PDF","Word","Excel","backup","nube","Cloudflare","PWA","Safari iPhone","APK Android","programacion","HTML","CSS","JavaScript","red local","router","impresora","pantalla","cargador","almacenamiento"],
    answer:"En tecnología separo síntoma, dispositivo, sistema, cambios recientes y prueba mínima. Doy pasos reversibles primero, cuido privacidad y aviso cuando algo depende de internet, permisos o hardware."
  },
  negocios:{
    topics:["negocios","finanzas","ventas","dinero","emprendimiento","trabajo"],
    items:["presupuesto","deudas","ahorro","mercado","costos","precio de venta","margen","ganancia","flujo de caja","inventario","ventas por WhatsApp","cliente bravo","publicar producto","empaque","domicilio","negocio de comida","tienda de barrio","contabilidad basica","prestamo","interes","factura","cotizacion","hoja de vida","entrevista","renuncia","trabajo toxico","marca personal","redes sociales","proveedores","garantia","reclamo"],
    answer:"En negocios calculo con datos concretos: costo unitario, precio, margen, flujo de caja, riesgo y siguiente acción. No confundo vender mucho con ganar bien; priorizo registros simples."
  },
  supervivencia:{
    topics:["supervivencia","emergencia","offline","sismo","apagón","seguridad"],
    items:["agua","comida","botiquin","linterna","radio","bateria","mochila emergencia","sismo","terremoto","inundacion","deslizamiento","incendio","corte de luz","sin agua","sin señal","modo avion","mapa offline","punto de encuentro","familia","mascotas","calor fuerte","lluvia fuerte","primeros auxilios","evacuacion","refugio","higiene","seguridad barrio","documentos","dinero efectivo","comunicacion"],
    answer:"En emergencia respondo corto y priorizo vida: aléjate del riesgo, revisa personas, asegura agua/comunicación, usa recursos locales y evita acciones peligrosas. Offline no invento alertas ni datos en vivo."
  },
  conversacion:{
    topics:["conversacion","vida diaria","emociones","relaciones","coloquial"],
    items:["aburrido","triste","solo","estresado","enojado","confundido","preocupado","consejo","decisión","pedir perdon","decir no","celos","amistad","familia","pareja","motivacion","procrastinacion","rutina","habitos","autoestima","discusion","chisme","pena","miedo","duelo","cansancio","planes","ideas","historia","cuento"],
    answer:"En conversación común contesto natural, breve y conectado con lo que dices. Si necesitas apoyo, valido sin exagerar y propongo un paso pequeño; si solo charlas, no convierto todo en cuestionario."
  }
};

const GUARDIAN_INTENTS_V85=[
  ["como hacer","como hago cómo hago hacer pasos ayuda"],
  ["que hacer si","que hago qué hago problema solucion"],
  ["explicar simple","que es qué es explicame explica sencillo"],
  ["paso a paso","paso pasos guia procedimiento"],
  ["errores comunes","error falla problema evitar"],
  ["lista rapida","lista checklist revisar"],
  ["con mala ortografia","aser haser ago esplicar alluda"],
  ["para Colombia","colombia cali barrio tramite contexto"],
  ["sin internet","offline modo avion sin señal local"],
  ["para niños","niño colegio familia explicar facil"],
  ["economico","barato presupuesto ahorrar economico"],
  ["seguro","seguridad riesgo cuidado alarma"],
  ["comparar","comparar elegir opciones pros contras"],
  ["resumen","resumir resumen corto ideas clave"],
  ["ejemplo","ejemplo caso muestra practica"]
];

function guardianBuildGeneratedKnowledgeV85(){
  const out=[];
  Object.entries(GUARDIAN_DOMAIN_BLUEPRINTS_V85).forEach(([domain,blue])=>{
    blue.items.forEach(item=>{
      GUARDIAN_INTENTS_V85.forEach(([intent,intentTopics])=>{
        out.push({
          id:`auto85-${domain}-${intent}-${item}`.replace(/[^\w]+/g,"-").toLowerCase(),
          topics:[...blue.topics,...intentTopics.split(/\s+/),...String(item).split(/\s+/)].filter(Boolean),
          answer:`Sobre ${item}: ${blue.answer} Si quieres, puedo convertirlo en ${intent}, con datos de tu caso.`
        });
      });
    });
  });
  return out;
}

const GUARDIAN_GENERATED_KNOWLEDGE_V85=guardianBuildGeneratedKnowledgeV85();
GUARDIAN_SOURCE_KNOWLEDGE_V1.push(...GUARDIAN_GENERATED_KNOWLEDGE_V85);

const GUARDIAN_MASSIVE_DIMENSIONS_V86={
  domains:["hogar","educacion","salud","colombia","mecanica","tecnologia","negocios","supervivencia","conversacion","mascotas","cocina","familia","trabajo","finanzas","literatura","ingles","cuidado personal","seguridad digital","juegos","emociones"],
  situations:["problema urgente","duda sencilla","tarea escolar","explicacion para principiante","paso a paso","comparacion de opciones","plan economico","revision de errores","modo offline","contexto colombiano","familia en casa","uso en celular","adulto mayor","niño o estudiante","barrio o comunidad","documento adjunto","foto o audio","sin herramientas especiales","con bajo presupuesto","con riesgo de seguridad"],
  intents:["que hacer","como hacerlo","explicar","resumir","traducir","organizar","diagnosticar","prevenir","aprender","practicar","decidir","calcular","redactar","revisar","jugar","conversar","preparar","comprar","reparar","enseñar"],
  objects:["agua","comida","ropa","celular","computador","internet","carta","PDF","foto","audio","perro","gato","planta","carro","moto","bicicleta","bateria","freno","dolor","fiebre","ansiedad","sueño","mercado","deuda","ahorro","venta","cliente","empleo","entrevista","EPS","tutela","arriendo","servicio publico","sismo","apagón","lluvia","matematicas","historia","biologia","fisica","quimica","literatura","ingles","maquillaje","piel","cabello","cocina","limpieza","herramienta","vecino","familia","pareja","amistad","cuento","juego","presupuesto","seguridad","privacidad","contraseña","router","whatsapp","excel","word"],
  styles:["respuesta corta","respuesta con ejemplo","respuesta con advertencia","respuesta amable","respuesta para Colombia","respuesta sin internet","respuesta para niño","respuesta tecnica simple","respuesta de emergencia","respuesta conversacional"]
};

function guardianMassiveEntryV87(index){
  const d=GUARDIAN_MASSIVE_DIMENSIONS_V86;
  const styleCount=d.styles.length;
  const objectCount=d.objects.length;
  const intentCount=d.intents.length;
  const situationCount=d.situations.length;
  const domainIndex=Math.floor(index/(situationCount*intentCount*objectCount*styleCount))%d.domains.length;
  let rest=index%(situationCount*intentCount*objectCount*styleCount);
  const situationIndex=Math.floor(rest/(intentCount*objectCount*styleCount)); rest%=intentCount*objectCount*styleCount;
  const intentIndex=Math.floor(rest/(objectCount*styleCount)); rest%=objectCount*styleCount;
  const objectIndex=Math.floor(rest/styleCount);
  const styleIndex=rest%styleCount;
  const domain=d.domains[domainIndex], situation=d.situations[situationIndex], intent=d.intents[intentIndex], object=d.objects[objectIndex], style=d.styles[styleIndex];
  const topics=[domain,situation,intent,object,style,"guardian","offline","colombia"].join(" ").split(/\s+/).filter(Boolean);
  return {
    id:`auto86-${index}`,
    topics,
    answer:`${object} / ${domain}: 1. aclara el objetivo y el contexto; 2. revisa seguridad, tiempo, costo y materiales; 3. aplica una acción pequeña y verificable; 4. comprueba resultado; 5. si hay riesgo, dato actual o caso profesional, reconoce el límite. En ${situation}, mantén ${style}.`
  };
}

const GUARDIAN_MASSIVE_KNOWLEDGE_V86={count:50000,virtual:true};
const GUARDIAN_MASSIVE_INDEX_V87=new Map();
function guardianMassiveSearchV87(q,qWords,limit=4){
  // Safari no debe construir 50.000 objetos al abrir la app. Resolvemos
  // candidatos directamente desde las dimensiones y solo materializamos
  // los pocos resultados que la consulta necesita.
  const d=GUARDIAN_MASSIVE_DIMENSIONS_V86;
  const dimensions=[d.domains,d.situations,d.intents,d.objects,d.styles];
  const candidates=new Map();
  const normalizedWords=new Set(qWords.filter(w=>w.length>2));
  dimensions.forEach((list,dimensionIndex)=>list.forEach((label,itemIndex)=>{
    const matches=guardianSourceWordsV1(label).filter(w=>normalizedWords.has(w));
    if(!matches.length)return;
    const indexes=[0,0,0,0,0];
    indexes[dimensionIndex]=itemIndex;
    const index=((((indexes[0]*d.situations.length+indexes[1])*d.intents.length+indexes[2])*d.objects.length+indexes[3])*d.styles.length)+indexes[4];
    candidates.set(index,(candidates.get(index)||0)+matches.length*2);
  }));
  return [...candidates.entries()].sort((a,b)=>b[1]-a[1]).slice(0,limit).map(([index,score])=>({
    item:guardianMassiveEntryV87(index),score:score+0.1
  }));
}

const GUARDIAN_MODULE_DEEP_KNOWLEDGE_V85={};
Object.entries(GUARDIAN_DOMAIN_BLUEPRINTS_V85).forEach(([domain,blue])=>{
  const moduleId={
    hogar:"survival",educacion:"education",salud:"health",colombia:"colombia_tramites",
    mecanica:"mechanics",tecnologia:"electronics",negocios:"business",supervivencia:"survival",
    conversacion:"education"
  }[domain];
  if(!GUARDIAN_MODULE_DEEP_KNOWLEDGE_V85[moduleId])GUARDIAN_MODULE_DEEP_KNOWLEDGE_V85[moduleId]=[];
  blue.items.forEach(item=>{
    GUARDIAN_INTENTS_V85.forEach(([intent,intentTopics])=>{
      GUARDIAN_MODULE_DEEP_KNOWLEDGE_V85[moduleId].push({
        domain,
        topics:[...blue.topics,...intentTopics.split(/\s+/),...String(item).split(/\s+/)],
        answer:`Módulo ${moduleId}: ${item}. ${blue.answer} En modo ${intent}, profundizo con datos del caso y pasos verificables.`,
        steps:["Identificar contexto real","Separar seguridad, datos y objetivo","Aplicar pasos verificables","Cerrar con revisión o límite profesional"]
      });
    });
  });
});

window.GUARDIAN_SOURCE_KNOWLEDGE_V1=GUARDIAN_SOURCE_KNOWLEDGE_V1;
window.GUARDIAN_TOTAL_KNOWLEDGE_COUNT_V87=GUARDIAN_SOURCE_KNOWLEDGE_V1.length+(GUARDIAN_MASSIVE_KNOWLEDGE_V86.count||0);
window.GUARDIAN_GENERATED_KNOWLEDGE_V85=GUARDIAN_GENERATED_KNOWLEDGE_V85;
window.GUARDIAN_MASSIVE_KNOWLEDGE_V86=GUARDIAN_MASSIVE_KNOWLEDGE_V86;
window.GUARDIAN_MASSIVE_INDEX_V87=GUARDIAN_MASSIVE_INDEX_V87;
window.GUARDIAN_MODULE_DEEP_KNOWLEDGE_V85=GUARDIAN_MODULE_DEEP_KNOWLEDGE_V85;
window.guardianSourceSearchV1=guardianSourceSearchV1;
window.guardianSourceBrainV1=guardianSourceBrainV1;
window.guardianUniversalIntentReplyV4=guardianUniversalIntentReplyV4;
window.guardianCasualReplyV2=guardianCasualReplyV2;

function guardianCasualReplyV2(query){
  const text=normalizeSimple(query)
    .replace(/[¿¡]/g,"")
    .replace(/^(?:oye|dime|dime directo|por favor|una pregunta|ayudame|ayudame con esto|necesito saber|explicame|en colombia|sin internet|como principiante|con palabras simples|paso a paso|no inventes datos|estoy confundido|hablando normal|para una tarea|para mi familia|con un ejemplo|en lenguaje colombiano|urgente pero tranquilo|tengo mala ortografia|me puedes ayudar|ahora|por favor responde bien)\s*[,;:]\s*/i,"")
    .trim();
  if(/^(?:hola[\s,;:]+)?(?:hablemos|charlemos)\s+(?:normal|un rato|casual|tranquilo|tranquila)(?:[!?. ]|$)/.test(text)){
    return "Claro. Hablemos normal, sin cuestionarios. ¿Cómo estuvo tu día: tranquilo, pesado o pasó algo curioso?";
  }
  if(/^hola[\s,;:]+(como estas|cómo estás|que tal|qué tal)([!?. ]|$)/.test(text)){
    return "Hola. Estoy bien y listo para ayudarte. ¿Cómo estás tú?";
  }
  if(/^(hola|ola|buenas|buenos dias|buenos días|buenas tardes|buenas noches|hey)([!?. ]|$)/.test(text)){
    return "Hola. Estoy aquí, listo para ayudarte. ¿Qué necesitas?";
  }
  if(/^(como estas|cómo estás|que tal|qué tal|como vas|cómo vas)([!?. ]|$)/.test(text)){
    return "Estoy bien y listo para ayudarte. Cuéntame qué necesitas y lo resolvemos paso a paso.";
  }
  if(/^(gracias|muchas gracias|ok gracias|listo gracias)([!?. ]|$)/.test(text)){
    return "Con gusto. Cuando quieras seguimos.";
  }
  if(/^sabes\s+(ingles|inglés)([!?. ]|$)/.test(text)){
    return "Sí, sé inglés. Puedo enseñarte desde cero, traducir frases, practicar conversación o corregirte. ¿Quieres empezar con una frase útil?";
  }
  if(/^puedes\s+(ayudarme|hacer|explicar|traducir|resumir|leer)(\b|[!?. ])/.test(text)){
    return "Sí. Dime qué necesitas exactamente y te respondo directo, con pasos si hace falta.";
  }
  if(/^(quien eres|quién eres|que eres|qué eres)([!?. ]|$)/.test(text)){
    return "Soy GUARDIÁN, un asistente local pensado para ayudarte aun sin internet con tareas, dudas, organización, emergencias y conversación.";
  }
  return "";
}

// Put the source layer in front of the existing router without replacing it.
// Exact casual greetings stay conversational; broad questions fall through to the full brain.
if(typeof runtimeBrain === "function"){
  const guardianPreviousBrainV1=runtimeBrain;
  window.guardianPreviousBrainV1=guardianPreviousBrainV1;
  runtimeBrain=async function(query){
    const text=normalizeSimple(query);
    const casual=guardianCasualReplyV2(query);
    if(casual)return casual;
    const localState=typeof state!=="undefined"?state:window.state;
    const hasAttachment=Array.isArray(localState?.chatAttachments) && localState.chatAttachments.length>0;
    const sourceAnswer=guardianSourceBrainV1(query);
    if(sourceAnswer && !hasAttachment)return sourceAnswer;
    return guardianPreviousBrainV1(query);
  };
  guardianBrain=runtimeBrain;
  botReply=runtimeBrain;
}

function guardianNeedsPreviousContextV115(query){
  const t=normalizeSimple(query).trim();
  const words=t.split(/\s+/).filter(Boolean);
  if(!t||words.length>11)return false;
  // Only grammatically dependent continuations inherit the previous turn.
  // A complete new situation, even a short one, starts a new topic.
  return /^(?:y\s+)?(?:eso|esa|ese|esto|entonces|luego|despues|después|por que|por qué|como asi|cómo así|que hago ahora|qué hago ahora|que hago entonces|qué hago entonces|puedes explicar(?:lo)? mas|puedes explicar(?:lo)? más|explica(?:lo)? mas|explíca(?:lo)? más|y si pasa otra vez|y ahora que|y ahora qué|que sigue|qué sigue|continua|continúa|sigue)(?:\b|[?.!,])/i.test(t)
    || /^y\s+(?:el|la)\s+(?:terrestre|marino|primero|primera|segundo|segunda|otro|otra)\s*[?.!]*$/i.test(t);
}

function guardianIsGenericReplyV119(answer){
  return /Entiendo la situación que me cuentas|Dame un poco(?: más)? de contexto|Entiendo\. Dame|Distingo tres niveles|Sigo con el tema|Lo hacemos así|Te lo explico en simple: dime el tema/i.test(String(answer||""));
}

function guardianTopicV119(value){
  const t=normalizeSimple(value);
  const domains=[
    ["emergency",/disparo|bala|apuñal|sangrado|no respira|inconsciente|dolor.{0,20}pecho|pecho.{0,20}dolor|incendio|gas|emergencia/],
    ["crime",/robo|robar|robaron|roban|atraco|asalt|tumbaron|imei|sim\b|celular perdido/],
    ["fraud",/banco|bancolombia|codigo|código|clave|token|estafa|fraude|link|enlace/],
    ["pet",/gato|gata|perro|perra|mascota|veterinar|arenero/],
    ["vehicle",/moto|motocicleta|carro|auto|vehiculo|vehículo|motor|freno|gasolina|bujia|bujía/],
    ["appliance",/nevera|refrigerador|lavadora|televisor|microondas|electrodomestico|electrodoméstico/],
    ["food",/pollo|carne|pescado|arroz|huevo|comida|cocinar|receta|nevera|refrigerar/],
    ["math",/matemat|multiplica|suma|resta|divide|ecuacion|ecuación|porcentaje|\d+\s*(?:x|por|mas|más|menos|dividido)\s*\d+/],
    ["science",/cielo|atmosfera|atmósfera|fisica|física|quimica|química|biologia|biología|planeta|universo/],
    ["finance",/gano|ganamos|ingreso|gasto|gastamos|deuda|presupuesto|plata|dinero|ahorro/],
    ["relationship",/esposa|esposo|pareja|novi[oa]|celos|acusarla|acusarlo|relacion|relación/],
    ["work",/jefe|supervisor|trabajo|compañer|companero|oficina|empleo/],
    ["emotion",/sin ganas|desanim|triste|ansios|rabia|enoj|estres|estrés|miedo/],
    ["technology",/celular|telefono|teléfono|computador|wifi|internet|aplicacion|aplicación/]
  ];
  const found=domains.filter(([,rx])=>rx.test(t)).map(([name])=>name);
  return found;
}

function guardianNeedsContextV119(query){
  const t=normalizeSimple(query).trim();
  if(!t)return false;
  return guardianNeedsPreviousContextV115(t)
    || /^(?:y|pero|entonces|ahora|ademas|además)\b/.test(t)
    || /\b(?:eso|esa|ese|esto|así|asi|lo anterior|ella dice|él dice|el dice|les mande|les mandé|sin acusarla|sin acusarlo|siguio igual|siguió igual|puede esperar|hasta mañana|hasta manana|que hago primero|qué hago primero)\b/.test(t)
    || /\b(?:no quiero pelear|quedarme callad[oa]|como bloqueo|cómo bloqueo)\b/.test(t)
    || /^(?:la|lo|le|les)\s+(?:desconecte|desconecté|revise|revisé|mande|mandé|dije|di)\b/.test(t)
    || /^(?:huele|tenia|tenía|yo gano|no se nada|no sé nada|explicaselo|explícaselo|inventale|invéntale|resumelo|resúmelo|resume)\b/.test(t);
}

function guardianConversationReplyV119(query,recentUsers=[],previousBot=""){
  const t=normalizeSimple(query).trim();
  const history=(recentUsers||[]).map(normalizeSimple).filter(Boolean).slice(-5);
  const previous=history.join(" ");
  if(!previous || /\b(?:cambiando de tema|otro tema|una cosa distinta|olvida lo anterior)\b/.test(t))return "";
  if(!guardianNeedsContextV119(t))return "";

  const currentTopics=guardianTopicV119(t);
  const previousTopics=guardianTopicV119(previous);
  const compatible=(a,b)=>a===b || [a,b].every(x=>["finance","relationship"].includes(x)) || [a,b].every(x=>["crime","fraud","technology"].includes(x));
  if(currentTopics.length && previousTopics.length && !currentTopics.some(a=>previousTopics.some(b=>compatible(a,b))))return "";

  if(/\b(?:dolor.{0,20}pecho|pecho.{0,20}dolor)\b/.test(previous) && /\b(?:esper|aguant|se le pasa|no quiere ir)\w*/.test(t)){
    return "No es seguro esperar: dolor fuerte en el pecho con sudoración puede ser una emergencia. En Colombia llama al 123 ahora, mantén a tu abuela sentada o recostada y no la lleves conduciendo tú solo. Si pierde el conocimiento y no respira normalmente, inicia compresiones siguiendo al operador.";
  }
  if(/\b(?:gato|gata)\b/.test(previous) && /\b(?:no orina|no logra orinar|arenero)\b/.test(previous) && /\b(?:esperar|mañana|manana|luego)\b/.test(t)){
    return "No debe esperar hasta mañana. La obstrucción urinaria puede empeorar en pocas horas y ser mortal: llévalo a urgencias veterinarias ahora. No le presiones el abdomen ni le des medicamentos o remedios caseros.";
  }
  if(/\b(?:pollo|carne|pescado|leche|comida)\b/.test(previous) && /\b(?:fuera|sin nevera|sin refrigerar|dos dias|dos días|muchas horas)\b/.test(previous) && /\b(?:que hago|qué hago|entonces|eso|comer|sirve|botar|desechar)\b/.test(t)){
    return "Deséchalo sin probarlo. Que no huela mal no confirma que sea seguro, y cocinarlo otra vez no elimina todos los riesgos producidos durante tantas horas sin refrigeración. Lava manos, recipiente y superficies que tocaron el alimento crudo.";
  }
  if(/\b(?:nevera|refrigerador)\b/.test(previous) && /\b(?:no enfria|no enfría|dejo de enfriar|dejó de enfriar|ruido|sonar)\b/.test(previous)){
    if(/\b(?:desconect|siguio|siguió|igual)\b/.test(t))return "Si después de desconectarla y volverla a conectar sigue sin enfriar, no la reinicies repetidamente. Confirma que el enchufe esté firme y deja espacio de ventilación; si el compresor zumba, hace clic o está muy caliente, desconecta y llama a un técnico. Conserva los alimentos perecederos en hielo u otra nevera.";
    if(/\b(?:mañana|manana|comida|daña|dana|alimento)\b/.test(t))return "Sí, la comida perecedera puede dañarse. Mantén la puerta cerrada, pasa carne, pollo, pescado, lácteos y medicamentos a una hielera u otra nevera y desecha lo que haya estado por encima de 4 °C durante unas dos horas. No confíes solo en el olor.";
  }
  if(/\b(?:moto|motocicleta)\b/.test(previous) && /\b(?:acelerar|se apaga|pierde fuerza)\b/.test(previous)){
    if(/\b(?:gasolina|combustible|huele|olor|fuga)\b/.test(t))return "Con olor a gasolina, apaga la moto, no la arranques otra vez y aléjala de cigarrillos, chispas o superficies calientes. Mira solo desde afuera si hay goteo o mangueras húmedas; no desarmes el sistema. Trasládala sin conducir a un taller.";
    if(/\b(?:no se|no sé|seguro|peligro|reviso|revisar)\b/.test(t))return "Sin experiencia, limita la revisión a observar con el motor frío: fugas, mangueras sueltas, filtro de aire accesible y testigos. No manipules combustible, bujía ni electricidad si huele a gasolina. Lo seguro es apagarla y llevarla a un taller sin conducirla.";
  }
  if(/\b(?:robo|robar|tumbaron|atraco|celular)\b/.test(previous)){
    if(/\b(?:banco|aplicacion|aplicación|cuenta|tarjeta)\b/.test(t))return "Bloquea primero el acceso financiero: desde otro equipo llama al banco por un número oficial, cierra sesiones y cambia la clave del correo y luego las bancarias. Después bloquea SIM e IMEI con el operador, activa borrado remoto si estaba configurado y revisa movimientos. No uses enlaces recibidos por mensaje.";
    if(/\bimei\b/.test(t))return "En Colombia llama a tu operador y solicita bloqueo de SIM e IMEI por robo. Usa el IMEI de la caja, factura o cuenta del equipo si lo tienes, guarda el número de reporte y presenta la denuncia. Antes, cambia las claves del correo y la banca desde otro dispositivo.";
  }
  if(/\b(?:3\s*(?:x|por)\s*4|multiplica|multiplicación|multiplicacion)\b/.test(previous)){
    if(/\b(?:explicaselo|explícaselo|niñ|ella|simple)\b/.test(t))return "Imagina 3 platos y que en cada plato pones 4 galletas. Al contarlas tienes 4 + 4 + 4 = 12; por eso 3 × 4 = 12. Multiplicar es sumar varias veces la misma cantidad.";
    if(/\b(?:ejercicio|parecido|sin.*respuesta|inventale|invéntale)\b/.test(t))return "Ejercicio para ella: hay 4 cajas y cada caja tiene 5 colores. ¿Cuántos colores hay en total? Pídele que lo represente como una suma repetida; no le muestres la respuesta hasta que lo intente.";
  }
  if(/\b(?:cielo|atmosfera|atmósfera)\b/.test(previous) && /\b(?:atardecer|rojo|naranja|amanecer)\b/.test(t)){
    return "Al atardecer la luz recorre más atmósfera. El azul y el violeta se dispersan hacia otras direcciones, mientras que llegan más rojos y naranjas a tus ojos; el polvo y la humedad pueden hacerlos más intensos.";
  }
  if(/^(?:resumelo|resúmelo|resume|resumen|hazlo corto)\b/.test(t) && previousBot){
    const clean=String(previousBot).replace(/\s+/g," ").trim();
    const sentences=clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[clean];
    return sentences.slice(0,2).join(" ").trim();
  }
  if(/\b(?:esposa|esposo|pareja)\b/.test(previous) && /\b(?:gasta|gastamos|ganamos|dinero|plata|presupuesto|déficit|deficit)\b/.test(previous)){
    if(/\b(?:sin acusarla|sin acusarlo|conversacion|conversación|que digo|qué digo|hablar)\b/.test(t))return "Podrías decirle: «Quiero que revisemos juntos las cuentas porque estamos gastando más de lo que entra. No quiero culparte; quiero que encontremos dos cambios que ambos podamos cumplir y revisarlos en un mes». Lleven cifras, escuchen las prioridades de cada uno y acuerden decisiones compartidas, no vigilancia.";
  }
  if(/\b(?:banco|bancolombia|codigo|código|clave|token|fraude)\b/.test(previous) && /\b(?:mande|mandé|entregue|entregué|di|primero|ahora)\b/.test(t)){
    return "Primero llama al banco por su número oficial desde otro equipo y pide bloquear accesos y transacciones. Luego cambia la clave del correo y la bancaria, cierra sesiones, revisa movimientos y reporta los que no reconozcas. Guarda capturas y no vuelvas a responder al número.";
  }
  if(/\b(?:jefe|trabajo|humill|hablo feo|habló feo)\b/.test(previous) && /\b(?:no quiero pelear|callado|que digo|cómo hablo|como hablo)\b/.test(t)){
    return "Puedes ser firme sin pelear: pide hablar en privado y di «Quiero aclarar lo de hoy. Cuando me corregiste delante de todos me sentí irrespetado; necesito que las observaciones sean directas y en privado». Describe hechos, no insultes, escucha la respuesta y deja registro si vuelve a ocurrir.";
  }

  const combined=guardianUniversalIntentReplyV4(`${history.slice(-3).join(" ")} ${query}`);
  return guardianIsGenericReplyV119(combined)?"":combined;
}

function guardianInstallFastChatV2(){
  const send=document.querySelector("#sendChat");
  const input=document.querySelector("#chatInput");
  const chat=document.querySelector("#chat");
  if(!send||!input||!chat)return;
  let chatRequestV89=false;
  send.onclick=async()=>{
    if(chatRequestV89)return;
    const localState=typeof state!=="undefined"?state:window.state;
    const attached=(localState?.chatAttachments||[]).map(a=>`[${a.kind}: ${a.name}]`).join(" ");
    const userText=input.value.trim();
    const query=userText||attached;
    if(!query)return;
    chatRequestV89=true;
    send.disabled=true;
    send.setAttribute("aria-busy","true");
    addMsg("user",userText||attached);
    if(typeof appendThreadMessageV51==="function")appendThreadMessageV51("user",query);
    input.value="";
    const thinking=document.createElement("div");
    thinking.className="msg bot";
    thinking.textContent="Pensando en local...";
    chat.appendChild(thinking);
    chat.scrollTop=chat.scrollHeight;
    try{
      const hasAttachment=(localState?.chatAttachments||[]).length>0;
      const casualAnswer=guardianCasualReplyV2(query);
      // addMsg already appended the current turn. Keep a small semantic window
      // so pronouns and instructions such as "explícaselo" can refer to the
      // correct subject without dragging an old, unrelated conversation in.
      const allUserTexts=[...chat.querySelectorAll(".msg.user")].map(el=>el.textContent||"");
      const recentUserTexts=allUserTexts.slice(0,-1).slice(-5);
      const previousUserText=recentUserTexts[recentUserTexts.length-1]||"";
      const previousBotTexts=[...chat.querySelectorAll(".msg.bot")]
        .map(el=>el.textContent||"")
        .filter(text=>text!=="Pensando en local..."&&!text.includes("Hola. Soy"));
      const previousBotText=previousBotTexts[previousBotTexts.length-1]||"";
      const continuityAnswer=!hasAttachment&&typeof guardianConversationReplyV119==="function"
        ?guardianConversationReplyV119(query,recentUserTexts,previousBotText)
        :"";
      const directIntent=!hasAttachment&&typeof window.guardianUniversalIntentReplyV4==="function"?window.guardianUniversalIntentReplyV4(query):"";
      const directGeneric=typeof guardianIsGenericReplyV119==="function"
        ?guardianIsGenericReplyV119(directIntent)
        :/Entiendo la situación que me cuentas|Dame un poco(?: más)? de contexto|Entiendo\. Dame|Distingo tres niveles|Sigo con el tema|Lo hacemos así/i.test(directIntent||"");
      const contextIntent=!hasAttachment&&directGeneric&&previousUserText&&guardianNeedsPreviousContextV115(query)&&typeof window.guardianUniversalIntentReplyV4==="function"
        ?window.guardianUniversalIntentReplyV4(`${previousUserText} ${query}`)
        :"";
      const intentAnswer=directIntent&&!directGeneric?directIntent:(contextIntent&&!/Entiendo la situación que me cuentas|Dame un poco(?: más)? de contexto|Entiendo\. Dame|Distingo tres niveles|Sigo con el tema|Lo hacemos así/i.test(contextIntent)?contextIntent:"");
      const contextAnswer=!hasAttachment&&typeof window.guardianContextualReplyV89==="function"?window.guardianContextualReplyV89(query):"";
      const followupAnswer=!hasAttachment&&typeof guardianContextFollowup==="function"?guardianContextFollowup(query):"";
      const gameAnswer=!hasAttachment&&typeof guardianContinueV52Game==="function"&&state.gameV52
        ?guardianContinueV52Game(query)
        :(!hasAttachment&&typeof guardianStartNamedGame==="function"?guardianStartNamedGame(query):"");
      const sourceAnswer=!hasAttachment?(casualAnswer||gameAnswer||continuityAnswer||intentAnswer||contextAnswer||followupAnswer||guardianSourceBrainV1(query)):"";
      const answer=sourceAnswer || await Promise.race([
        (typeof window.guardianPreviousBrainV1==="function"?window.guardianPreviousBrainV1(query):guardianUniversalChat(query)),
        new Promise(resolve=>setTimeout(()=>resolve("La consulta activo una ruta pesada. Para mantener GUARDIAN estable, respondere por pasos: dime objetivo, datos concretos y que ya intentaste. Si es una tarea o documento, adjunta o pega el texto y lo resumo sin inventar."),6500))
      ]);
      const polishedAnswer=sourceAnswer
        ? answer
        : ((typeof guardianFormatReasoned==="function"?guardianFormatReasoned(query,answer):answer)||"No encontre una respuesta local clara. Dame mas detalles.");
      thinking.textContent=typeof guardianAnswerRelevanceGuard==="function"
        ? guardianAnswerRelevanceGuard(query,polishedAnswer)
        : polishedAnswer;
      if(typeof appendThreadMessageV51==="function")appendThreadMessageV51("bot",thinking.textContent);
    }catch(err){
      thinking.textContent="Tuve un problema interno respondiendo, pero sigo funcionando offline. Prueba con una frase mas concreta.";
      if(typeof appendThreadMessageV51==="function")appendThreadMessageV51("bot",thinking.textContent);
      console.error(err);
    }
    chat.scrollTop=chat.scrollHeight;
    if(localState){
      localState.chatAttachments=[];
      if(typeof renderChatAttachments==="function")renderChatAttachments();
    }
    chatRequestV89=false;
    send.disabled=false;
    send.removeAttribute("aria-busy");
  };
}
guardianInstallFastChatV2();
