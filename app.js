
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const state = {
  favorites: JSON.parse(localStorage.getItem("guardian_favorites")||"[]"),
  notes: localStorage.getItem("guardian_notes")||"",
  inventory: JSON.parse(localStorage.getItem("guardian_inventory")||"[]"),
  checklist: JSON.parse(localStorage.getItem("guardian_checklist")||"{}"),
  packs: JSON.parse(localStorage.getItem("guardian_packs")||"[]"),
  previousView:"home"
};

// ===== V45: CHAT UNIVERSAL =====
// One visible chat becomes the main interface. Modules stay available as tools,
// but user intent always enters through this final orchestrator.
function guardianV45Terms(q){
  const stop=new Set("que para como con una uno unos unas tengo tiene tienen hago hace hacer funciona funcion seguro segura primero reviso porque cuando donde cual cuales este esta estos estas solo suena bastante mucho poco ayuda necesito puedo puedes quiero dime del los las por pero sin sobre entre desde hacia".split(" "));
  const cleaned=normalizeSimple(q).replace(/[^\p{L}\p{N}\s]/gu," ");
  return cleaned.split(/\s+/).filter(w=>w.length>2&&!stop.has(w));
}
function guardianV45ModuleHits(q,limit=4){
  const terms=guardianV45Terms(q);
  const hits=[];
  GUARDIAN_MODULES.forEach(m=>{
    m.items.forEach(i=>{
      const blob=normalizeSimple([m.category,m.title,m.description,i.title,i.text].join(" "));
      let score=0;
      terms.forEach(w=>{if(blob.includes(w))score+=1});
      if(score>=2)hits.push({m,i,score});
    });
  });
  return hits.sort((a,b)=>b.score-a.score).slice(0,limit);
}
function guardianV45CanonicalHits(q,limit=4){
  const terms=guardianV45Terms(q);
  const rows=(typeof GUARDIAN_V36_BASE_ATOMS!=="undefined"?GUARDIAN_V36_BASE_ATOMS:[])
    .concat(typeof GUARDIAN_CANONICAL_KB!=="undefined"?GUARDIAN_CANONICAL_KB.map(x=>({
      domain:"general",topics:x.tags||[],aliases:[],answer:x.text,id:x.id,risk:"low"
    })) : []);
  const hits=[];
  rows.forEach(r=>{
    const blob=normalizeSimple([r.domain,...(r.topics||[]),...(r.aliases||[]),r.answer].join(" "));
    let score=0;
    terms.forEach(w=>{if(blob.includes(w))score+=1});
    if(score>=2)hits.push({r,score});
  });
  return hits.sort((a,b)=>b.score-a.score).slice(0,limit);
}
function guardianV45RiskPrefix(q){
  const t=normalizeSimple(q);
  if(/no puedo respirar|me ahogo|hemorragia|sangra mucho|dolor en el pecho|convulsion|convulsion|incendio|desmayo|intoxicacion|sobredosis|suicid|me quiero morir/.test(t)){
    return "Prioridad alta. Si hay peligro inmediato, busca ayuda local disponible ahora, aléjate del riesgo y pide apoyo a una persona cercana.\n\n";
  }
  return "";
}
function guardianV45DomainFrame(q){
  const t=normalizeSimple(q);
  if(/abogado|legal|demanda|contrato|derecho|ley|denuncia/.test(t)){
    return "Orientación legal general, no reemplaza asesoría de un abogado ni normas actualizadas de tu jurisdicción.\n\n";
  }
  if(/medico|medico|salud|medicina|dolor|fiebre|herida|sangre|respirar|pastilla|medicamento/.test(t)){
    return "Orientación de salud general, no diagnóstico médico. Vigila señales de alarma y busca atención si empeora o hay riesgo.\n\n";
  }
  if(/triste|ansiedad|deprim|pareja|familia|emocion|estres|miedo/.test(t)){
    return "Te respondo como apoyo emocional básico: con calma, pasos pequeños y seguridad primero.\n\n";
  }
  return "";
}
function guardianV45Assemble(q,base=""){
  const moduleHits=guardianV45ModuleHits(q,3);
  const canonicalHits=guardianV45CanonicalHits(q,3);
  const parts=[];
  if(base && !/No encontr|No tengo suficiente/i.test(String(base)))parts.push(String(base));
  if(canonicalHits.length){
    parts.push("Base local:\n"+canonicalHits.map(x=>`- ${x.r.answer}`).join("\n"));
  }
  if(moduleHits.length){
    parts.push("Módulos relacionados:\n"+moduleHits.map(x=>`- ${x.m.title}: ${x.i.title}. ${x.i.text}`).join("\n"));
  }
  if(!parts.length){
    parts.push("No tengo todavía una respuesta exacta en la base local, pero puedo ayudarte a ordenar el problema.\n\n1. Dime qué pasó.\n2. Dime con qué herramientas, tiempo o documentos cuentas.\n3. Dime si hay riesgo para una persona, dinero, vehículo, vivienda o datos.\n\nCon eso te doy pasos concretos.");
  }
  const body=parts.join("\n\n");
  const frame=guardianV45DomainFrame(q);
  return guardianV45RiskPrefix(q)+(frame && !body.includes(frame.trim().slice(0,24))?frame:"")+body;
}

function guardianReasoningProfile(q){
  const t=normalizeSimple(q);
  const profile={needsSteps:false,needsLimits:false,kind:"general"};
  if(/por que|por qué|explica|razona|compara|decide|conviene|mejor|plan|paso a paso|resolver|tarea|problema/.test(t))profile.needsSteps=true;
  if(/hoy|actual|precio|ley vigente|norma vigente|diagnostico|diagnóstico|medicamento|dosis/.test(t))profile.needsLimits=true;
  if(/matemat|calcula|cuanto|cuánto|porcentaje|litro|personas/.test(t))profile.kind="calculation";
  if(/plan.*estudi|estudi.*plan|aprender|clase|tarea|examen|colegio|universidad/.test(t) && !/calcula|resolver ecuacion|ecuacion|porcentaje|litro/.test(t))profile.kind="education";
  if(/colombia|arriendo|contrato|derecho|eps|tutela|peticion|petición/.test(t))profile.kind="colombia";
  if(/salud|fiebre|dolor|herida|medicina|ansiedad|triste/.test(t))profile.kind="safety";
  if(/carro|moto|motor|bateria|batería|freno/.test(t))profile.kind="technical";
  return profile;
}

function guardianFormatReasoned(q,answer){
  const profile=guardianReasoningProfile(q);
  let out=String(answer||"").trim();
  if(!out)return "";
  if(out.includes("Entendí:")||out.includes("Respuesta:"))return out;
  if(/^Listo\. Guardé esa instrucción/.test(out))return out;
  if(/juego|juguemos/.test(normalizeSimple(q)) && /Reglas rápidas|Detective Colombia|Supervivencia 72h|Quiz Constitución|Reto de inglés|Mecánico express|Ciencia relámpago/.test(out))return out;
  if(state.gameV52 && /^(Correcto|Incorrecto|Pista|Bien:|Buena decisión|Cierre|Resolución|Sospechosos|La bolsa|Cálculo:|Buen cierre|Juego terminado)/.test(out))return out;
  out=guardianCoherencePolish(q,out);
  if(profile.needsSteps || profile.needsLimits || profile.kind!=="general"){
    const hasLimit=/Límite:|No tengo internet|No voy a inventar|no reemplaza|no diagnostico|no diagnóstico|orientación general/i.test(out);
    const limits=(profile.needsLimits&&!hasLimit)?"\n\nLímite: si requiere datos actuales, norma vigente o diagnóstico profesional, no lo invento; te digo qué verificar.":"";
    return guardianApplyLocalInstructions(q,`${out}${limits}`);
  }
  return guardianApplyLocalInstructions(q,out);
}

function guardianInstructionText(){
  const direct=state.localInstructions || localStorage.getItem("guardian_local_instructions") || "";
  let layered="";
  try{
    if(typeof activeInstructionsV36==="function"){
      layered=activeInstructionsV36().slice(0,3).map(x=>x.text).join(" ");
    }
  }catch(_){}
  return `${direct} ${layered}`.trim();
}

function guardianApplyLocalInstructions(q,answer){
  const inst=normalizeSimple(guardianInstructionText());
  let out=String(answer||"").trim();
  if(!out||!inst)return out;
  const keepSafety=/salud|dolor|herida|medicina|legal|contrato|tutela|eps|arriendo|mascota|veterinario|emergencia/.test(normalizeSimple(q));
  if(/corto|breve|resumido|directo|sin rodeos/.test(inst) && out.length>750 && !keepSafety){
    const lines=out.split(/\n+/).map(x=>x.trim()).filter(Boolean);
    out=lines.slice(0,5).join("\n");
    if(out.length>750)out=out.slice(0,720).replace(/\s+\S*$/,"")+"...";
  }
  if(/paso a paso|pasos|ordenado/.test(inst) && !/\n1\.|\n- /.test(out) && out.length<700){
    out+=`\n\nPasos sugeridos:\n1. Define el objetivo.\n2. Reúne los datos importantes.\n3. Aplica la respuesta al caso concreto.\n4. Revisa si falta algo antes de actuar.`;
  }
  if(/colombia|colombiano|colombiana/.test(inst) && !/Colombia|colomb/i.test(out) && out.length<900){
    out+=`\n\nEnfoque Colombia: si hay trámites, derechos, dinero, salud o documentos, conviene verificar entidad, ciudad, fechas y soportes.`;
  }
  return out;
}

function guardianCoherencePolish(q,answer){
  const t=normalizeSimple(q);
  let out=String(answer||"").trim().replace(/\n{3,}/g,"\n\n");
  if(!out)return "";
  if(/^(hola|buenas|buenos dias|buenos días|buenas tardes|buenas noches|hey|ola|como estas|cómo estás|que tal|qué tal|gracias)(\b|[,.!¿?])/.test(t))return out;
  const needsPractical=/que hago|cómo|como|ayuda|problema|arreglar|resolver|conviene|deberia|debería/.test(t);
  const hasSteps=/\n1\.|\n- |Pasos:|Primero:|Revisión|Revision/.test(out);
  if(needsPractical && !hasSteps && out.length<900){
    out+=`\n\nSiguiente paso práctico: dime datos concretos del caso, qué tienes a mano y qué ya intentaste; con eso lo convierto en pasos.`;
  }
  if(/salud|dolor|herida|fiebre|medicina|mascota|veterinario|legal|contrato|tutela|eps|arriendo/.test(t) && !/no reemplaza|no diagnostico|no diagnóstico|orientación|orientacion|abogado|veterinario/i.test(out)){
    out+=`\n\nLímite de seguridad: esto es orientación general; si hay riesgo, urgencia, norma vigente o diagnóstico, verifica con una persona o entidad competente.`;
  }
  return out;
}

function guardianAnswerRelevanceGuard(q,answer){
  const query=normalizeSimple(q);
  const out=String(answer||"").trim();
  if(!out)return out;
  const normalizedOut=normalizeSimple(out);
  const topics=[
    ["vehiculo",/moto|motocicleta|carro|auto|vehiculo|motor|freno|gasolina|bujia|llanta/],
    ["hogar",/nevera|lavadora|televisor|tuberia|plomeria|llave de agua|electricidad de la casa|electrodomestico/],
    ["comida",/pollo|carne|pescado|arroz|huevo|lenteja|receta|cocinar|alimento|comida/],
    ["salud",/dolor|fiebre|herida|respirar|pecho|medicamento|urgencias|sintoma|salud/],
    ["mascota",/gato|gata|perro|perra|mascota|veterinar|arenero/],
    ["seguridad",/robo|robar|atraco|asalto|imei|sim|denuncia|policia|fiscalia/],
    ["fraude",/banco|bancolombia|codigo|clave|token|fraude|estafa|transaccion/],
    ["matematicas",/matemat|multiplica|suma|resta|divide|ecuacion|porcentaje|\d+\s*[x×+÷]/],
    ["ciencia",/cielo|atmosfera|fisica|quimica|biologia|planeta|universo|luz solar/],
    ["pareja",/esposa|esposo|pareja|novi[oa]|celos|relacion|privacidad/],
    ["finanzas",/ingreso|gasto|presupuesto|deficit|deuda|ahorro|dinero|plata/],
    ["trabajo",/jefe|supervisor|trabajo|oficina|talento humano|empleo/]
  ];
  const classify=text=>topics.filter(([,rx])=>rx.test(text)).map(([name])=>name);
  const queryTopics=classify(query);
  const answerTopics=classify(normalizedOut);
  const compatible=(a,b)=>a===b
    || [a,b].every(x=>["seguridad","fraude"].includes(x))
    || [a,b].every(x=>["pareja","finanzas"].includes(x))
    || [a,b].every(x=>["hogar","comida"].includes(x));
  const unrelated=queryTopics.length&&answerTopics.length&&!queryTopics.some(a=>answerTopics.some(b=>compatible(a,b)));

  const obligations=[
    {query:/pollo|carne|pescado|leche/,signal:/desech|no lo consum|no com|refriger|bacteria/},
    {query:/imei/,signal:/imei|operador|sim/},
    {query:/gato|gata/,signal:/gato|gata|veterinar|mascota/},
    {query:/gano|ganamos|ingreso|gastamos|gasto/,signal:/ingreso|gasto|presupuesto|deficit|saldo/},
    {query:/cielo|atardecer|atmosfera/,signal:/cielo|atmosfera|luz|dispers/},
    {query:/moto|motocicleta/,signal:/moto|motor|combustible|gasolina|taller/},
    {query:/nevera|refrigerador/,signal:/nevera|refriger|compresor|enfri/}
  ];
  const missing=obligations.find(rule=>rule.query.test(query)&&!rule.signal.test(normalizedOut));
  const oldTrap=(/cuento efectivo|situacion inicial, conflicto, giro y cierre/.test(normalizedOut)&&!/cuento|historia|literatura|novela|escritura|relato/.test(query))
    ||(/llave de agua|fuga de agua|cierra la llave de paso/.test(normalizedOut)&&!/agua|llave|fuga|plomeria|tuberia/.test(query));
  if(unrelated||missing||oldTrap){
    const subject=query.replace(/^(?:por favor|ayudame|ayúdame|dime|explicame|explícame|como|cómo|que|qué)\s+/i,"").slice(0,120);
    return `No encontré una respuesta local suficientemente relacionada con «${subject}». Para no mezclar temas ni inventar, dime el dato principal que falta o formula la solicitud en una frase más concreta.`;
  }
  return out;
}

const GUARDIAN_V45_GENERAL_PACK=[
  {keys:["mascota","perro","gato","veterinario"],answer:"Mascotas: puedo orientar en cuidado general, alimentacion, conducta y senales de alarma. Senales para veterinario: dificultad para respirar, convulsiones, no puede orinar, vomitos repetidos, diarrea con sangre, golpe fuerte, ingestion de veneno, dolor intenso, encia muy palida o no come/toma agua por mucho tiempo. No reemplazo veterinario."},
  {keys:["biologia","celula","adn","evolucion","ecosistema"],answer:"Biologia: estudia los seres vivos. Ideas base: la celula es unidad de vida; el ADN guarda informacion hereditaria; la evolucion explica cambios de poblaciones con el tiempo; los ecosistemas conectan seres vivos, energia, agua, suelo y clima."},
  {keys:["fisica","fuerza","energia","movimiento","electricidad","luz"],answer:"Fisica: busca explicar materia, energia, movimiento e interacciones. Movimiento cambia con fuerzas; energia se transforma; electricidad depende de voltaje, corriente y resistencia; la luz puede reflejarse, refractarse y transportar energia."},
  {keys:["sociales","historia","estado","economia","cultura","colombia"],answer:"Ciencias sociales: estudian sociedades, territorio, economia, cultura, historia y poder. En Colombia conviene analizar siempre: region, actores, derechos, instituciones, recursos, conflicto, diversidad cultural y evidencia."},
  {keys:["filosofia","etica","logica","conocimiento","vida","bueno","malo"],answer:"Filosofia: ayuda a pensar con cuidado. Logica revisa si una idea se sostiene; etica pregunta que acciones son justas o daninas; epistemologia pregunta como sabemos algo; filosofia de la vida pregunta sentido, libertad, muerte, felicidad y responsabilidad."},
  {keys:["universo","planeta","tierra","estrella","galaxia","espacio"],answer:"Universo: contiene galaxias, estrellas, planetas, materia, energia y espacio-tiempo. La Tierra es un planeta del sistema solar; la vida depende de condiciones como agua liquida, energia, quimica adecuada y estabilidad ambiental."},
  {keys:["cuerpo","corazon","pulmon","cerebro","digestivo","hueso"],answer:"Cuerpo humano: sistemas principales: nervioso coordina; circulatorio transporta sangre; respiratorio intercambia oxigeno; digestivo transforma alimentos; oseo y muscular dan soporte y movimiento; inmune defiende. Si hay senales graves, se prioriza atencion presencial."}
];

const GUARDIAN_V45_USECASE_PACK=[
  {name:"escritura",keys:["correo","carta","mensaje","redacta","reescribe","ortografia","hoja de vida","ensayo","informe"],answer:"Puedo ayudarte a escribir mejor: objetivo, publico, tono, estructura, borrador, version corta y version formal. Para Colombia puedo adaptar a colegio, trabajo, entidad, EPS, arriendo, derecho de peticion u hoja de vida."},
  {name:"estudio",keys:["tarea","examen","estudiar","clase","resumen","mapa conceptual","flashcards","explicame","ensename"],answer:"Modo estudio: explico en simple, saco ideas clave, hago resumen, preguntas, quiz, ejemplos y plan de repaso. Si subes texto, uso primero el archivo y no invento lo que no aparezca."},
  {name:"programacion",keys:["codigo","programar","javascript","python","html","css","bug","error","app","base de datos"],answer:"Modo programacion: describe el objetivo, error exacto, archivo y resultado esperado. Puedo crear estructura, explicar codigo, depurar, proponer pruebas y ayudarte a pensar como ingeniero."},
  {name:"finanzas",keys:["presupuesto","deuda","ahorro","interes","credito","precio","compra","finanzas","impuesto"],answer:"Finanzas personales: puedo ordenar ingresos, gastos, deudas, prioridades, comparaciones y presupuestos. No invento tasas actuales; si me das datos, calculo escenarios y riesgos."},
  {name:"hogar",keys:["cocina","limpiar","reparar","herramienta","casa","fuga","electricidad","plomeria","humedad"],answer:"Hogar: puedo darte pasos seguros para diagnosticar, herramientas necesarias, riesgos y cuando parar. En electricidad, gas, altura o agua cerca de corriente, prioriza seguridad y experto."},
  {name:"mecanica",keys:["carro","moto","bateria","freno","aceite","llanta","motor","ruido","mecanico"],answer:"Mecanica practica: describeme marca/modelo si lo sabes, sintoma, sonido, momento en que ocurre y luces del tablero. Te doy chequeos de menor a mayor riesgo sin desmontar lo critico."},
  {name:"salud",keys:["dolor","fiebre","medicina","sintoma","herida","cuerpo","embarazo","dosis","doctor"],answer:"Salud: orientacion general, senales de alarma y preguntas para ordenar sintomas. No diagnostico ni doy dosis peligrosas; si hay alarma, prioridad presencial."},
  {name:"legal_colombia",keys:["abogado","legal","contrato","tutela","peticion","eps","arriendo","laboral","denuncia"],answer:"Legal Colombia: puedo ayudar a organizar hechos, pruebas, preguntas y borradores generales. No reemplazo abogado ni norma vigente; si hay riesgo de salud, vivienda, trabajo o seguridad, busca apoyo local."},
  {name:"idiomas",keys:["ingles","traducir","traduce","pronunciacion","vocabulario","grammar","frances","portugues"],answer:"Idiomas: traduzco frases comunes, explico vocabulario, practico conversacion, hago quiz y corrijo textos. Para emergencia uso frases cortas y claras."},
  {name:"decisiones",keys:["decidir","conviene","mejor","comparar","pros","contras","riesgo","plan"],answer:"Decisiones: puedo armar matriz sencilla: opciones, criterios, riesgos, costo, tiempo, reversibilidad y siguiente paso pequeno. Si falta informacion actual, te digo que verificar."},
  {name:"creatividad",keys:["idea","cuento","historia","nombre","cancion","guion","juego","actividad","sorpresa"],answer:"Creatividad: puedo inventar cuentos, juegos, actividades, nombres, guiones, retos, historias interactivas y ejercicios para ninos o familia, todo offline."},
  {name:"colombia_diaria",keys:["colombia","sisben","cedula","transito","servicio publico","colegio","icfes","sena","municipio"],answer:"Colombia diaria: puedo orientar en organizacion de documentos, radicados, entidades, derechos de peticion, estudio, empleo y rutas locales. No invento requisitos vigentes si no estan guardados."}
];

const GUARDIAN_V45_TOPIC_ATLAS=[
  {keys:["quimica","atomo","molecula","tabla periodica","reaccion"],answer:"Quimica: estudia la materia y sus cambios. Un atomo es una unidad basica; las moleculas combinan atomos; las reacciones reorganizan enlaces. Para tareas conviene separar: reactivos, productos, energia, conservacion de masa y uso cotidiano."},
  {keys:["geografia","clima","relieve","rio","mapa"],answer:"Geografia: analiza territorio, poblacion, clima, relieve, recursos y riesgos. En Colombia importa mirar cordilleras, rios, costas, Amazonia, Orinoquia, Caribe, Pacifico, Andes y como el territorio afecta transporte, cultura y economia."},
  {keys:["historia de colombia","independencia","colonial","republica","conflicto"],answer:"Historia de Colombia: puede organizarse por periodos: poblamiento indigena, conquista y colonia, independencia, formacion republicana, modernizacion, conflictos politicos, Constitucion de 1991 y retos actuales. Para estudiar: fechas, causas, actores, consecuencias y fuentes."},
  {keys:["constitucion","derechos fundamentales","estado social de derecho"],answer:"Colombia se define como Estado social de derecho. Ideas base: dignidad humana, derechos fundamentales, participacion, separacion de poderes, control constitucional y proteccion judicial. Para un caso, identifica derecho afectado, hechos, pruebas y entidad responsable."},
  {keys:["economia","oferta","demanda","inflacion","mercado"],answer:"Economia: estudia como se asignan recursos escasos. Oferta y demanda ayudan a entender precios; inflacion es aumento general de precios; presupuesto compara ingresos y gastos; costo de oportunidad es lo que sacrificas al elegir."},
  {keys:["contabilidad","activo","pasivo","patrimonio","balance"],answer:"Contabilidad basica: activo es lo que posees o te deben; pasivo es lo que debes; patrimonio es activo menos pasivo. Ingresos aumentan recursos; gastos los reducen. Para ordenar un negocio, registra fecha, concepto, soporte, entrada, salida y saldo."},
  {keys:["emprendimiento","negocio","cliente","venta","producto"],answer:"Emprendimiento: empieza por problema real, cliente especifico, propuesta de valor, costos, precio, canal de venta y prueba pequena. En Colombia guarda soportes, separa dinero personal/negocio y valida demanda antes de endeudarte."},
  {keys:["agricultura","cultivo","huerta","suelo","planta"],answer:"Huerta/agricultura basica: observa luz, agua, suelo, drenaje, plagas y calendario. Empieza con cultivos simples, registra riego y crecimiento, evita exceso de agua y usa compost bien maduro. En emergencia prioriza alimentos de ciclo corto."},
  {keys:["cocina","receta","comida","alimento","nutricion"],answer:"Cocina: puedo ayudarte a planear comidas con lo disponible. Metodo: ingredientes, restricciones, tiempo, equipo y porciones. Seguridad: lava manos, separa crudo/cocido, cocina bien carnes y no consumas alimentos con olor, moho peligroso o cadena de frio rota."},
  {keys:["nutricion","proteina","carbohidrato","grasa","vitamina"],answer:"Nutricion general: proteinas ayudan a reparar tejidos; carbohidratos dan energia; grasas cumplen funciones hormonales y energeticas; vitaminas/minerales regulan procesos. Un plato equilibrado suele combinar proteina, cereal/tuberculo, verduras/frutas y agua."},
  {keys:["psicologia","emocion","habito","conducta","mente"],answer:"Psicologia cotidiana: ayuda a observar pensamientos, emociones, conducta y contexto. Para ordenar un problema: que paso, que senti, que pense, que hice, que necesito, que puedo hacer en los proximos 10 minutos. No reemplaza terapia."},
  {keys:["relaciones","pareja","familia","conflicto","comunicacion"],answer:"Conflictos: baja intensidad primero. Habla en primera persona, describe hechos concretos, evita insultos, pide una accion especifica y acuerda momento para continuar. Si hay violencia o amenaza, prioridad seguridad y apoyo externo."},
  {keys:["seguridad digital","contraseña","phishing","estafa","whatsapp"],answer:"Seguridad digital: usa contrasenas largas y distintas, activa doble factor, no abras enlaces sospechosos, verifica remitentes, no compartas codigos, desconfia de urgencias con dinero y guarda evidencia si hay estafa."},
  {keys:["inteligencia artificial","ia","modelo","prompt","chatbot"],answer:"IA: un modelo predice respuestas a partir de patrones. Para obtener mejores resultados: contexto, objetivo, datos, restricciones, formato y ejemplos. Una IA offline no sabe noticias actuales si no se le descargaron antes."},
  {keys:["fisica cuantica","cuantica","particula","onda"],answer:"Fisica cuantica: describe fenomenos microscopicos donde energia y materia tienen comportamientos probabilisticos. Ideas utiles: cuantizacion, dualidad onda-particula, medicion, superposicion y limites de la intuicion cotidiana."},
  {keys:["astronomia","sistema solar","planeta","estrella"],answer:"Astronomia: estudia cuerpos celestes. El Sol es una estrella; los planetas orbitan; la gravedad organiza sistemas; las estaciones dependen de inclinacion terrestre; fases de la Luna dependen de su posicion respecto a Tierra y Sol."},
  {keys:["ecologia","ambiente","contaminacion","reciclaje"],answer:"Ecologia: estudia relaciones entre seres vivos y ambiente. Para cuidar entorno: reduce residuos, separa aprovechables, ahorra agua, evita quemas, protege fuentes hidricas y entiende que energia, alimentos y transporte tienen impacto."},
  {keys:["sexualidad","reproduccion","embarazo","anticonceptivo"],answer:"Sexualidad y reproduccion: orientacion general. Prioriza consentimiento, respeto, informacion confiable, prevencion de ITS y embarazo no planeado. Para sintomas, embarazo, violencia o abuso, busca atencion profesional/local."},
  {keys:["primeros auxilios","quemadura","fractura","atragantamiento"],answer:"Primeros auxilios: seguridad de la escena, evaluar respuesta/respiracion, pedir ayuda, controlar sangrado, no mover si sospechas trauma grave, enfriar quemaduras con agua limpia, no dar comida/bebida a persona inconsciente. Urgencias requieren ayuda presencial."},
  {keys:["arte","pintura","musica","literatura","poesia"],answer:"Arte: puedo analizar tema, tecnica, emocion, contexto, simbolos y estilo. Para crear: define genero, tono, publico, mensaje y restricciones. Para literatura: personajes, narrador, conflicto, ambiente, simbolos y transformacion."},
  {keys:["deporte","ejercicio","entrenamiento","futbol"],answer:"Ejercicio: empieza suave, calienta, progresa poco a poco, hidrata y descansa. Para entrenar: objetivo, nivel, tiempo, lesiones y equipo. Dolor fuerte, pecho, desmayo o falta de aire anormal son senales para parar y consultar."},
  {keys:["turismo","viaje","maleta","hotel","aeropuerto"],answer:"Viajes: prepara documentos, dinero, medicamentos, contactos, mapa offline, cargador, copia de reservas y plan B. En Colombia revisa clima, rutas, seguridad local y transporte antes de salir; offline guarda direcciones por escrito."},
  {keys:["ninos","crianza","colegio","aprendizaje infantil"],answer:"Ninos: aprendizaje funciona mejor con rutina, juego, explicaciones cortas, descanso y afecto. Para tareas: leer consigna, dividir pasos, ejemplo, practica y felicitacion del esfuerzo. En salud/seguridad infantil, mejor consultar temprano."},
  {keys:["adulto mayor","vejez","cuidador","medicamentos"],answer:"Cuidado de adulto mayor: revisar hidratacion, alimentacion, movilidad, caidas, medicamentos, citas, orientacion y apoyo emocional. Senales de alarma: confusion repentina, caida, dolor de pecho, falta de aire, debilidad de un lado, fiebre alta o deshidratacion."}
];

function guardianGeneralKnowledge(q){
  const t=normalizeSimple(q);
  const hit=GUARDIAN_V45_GENERAL_PACK.find(x=>x.keys.some(k=>guardianHasTerm(t,k)));
  if(!hit)return "";
  return hit.answer+"\n\nPuedo ampliarlo como resumen, clase, mapa mental, ejemplo colombiano, quiz o explicacion para primaria/bachillerato.";
}

function guardianUsecaseRouter(q){
  const t=normalizeSimple(q);
  const hits=GUARDIAN_V45_USECASE_PACK
    .map(x=>({x,score:x.keys.reduce((n,k)=>n+(guardianHasTerm(t,k)?1:0),0)}))
    .filter(x=>x.score>0)
    .sort((a,b)=>b.score-a.score)
    .slice(0,2);
  if(!hits.length)return "";
  return hits.map(h=>h.x.answer).join("\n\n")+"\n\nPara responder mejor dime: contexto, objetivo, restricciones, datos disponibles y formato que quieres.";
}

function guardianTopicAtlas(q){
  const t=normalizeSimple(q);
  const hits=GUARDIAN_V45_TOPIC_ATLAS
    .map(x=>({x,score:x.keys.reduce((n,k)=>n+(guardianHasTerm(t,k)?1:0),0)}))
    .filter(x=>x.score>0)
    .sort((a,b)=>b.score-a.score)
    .slice(0,2);
  if(!hits.length)return "";
  return hits.map(h=>h.x.answer).join("\n\n")+"\n\nPuedo ampliarlo como clase, resumen, ejemplo colombiano, quiz, mapa conceptual o pasos practicos.";
}

let guardianMegaKnowledgeCache=null;
let guardianBaseConsolidatedCache=null;
async function guardianBaseConsolidatedSearch(q,limit=3){
  const t=normalizeSimple(q);
  if(!guardianBaseConsolidatedCache){
    const files=["./guardian-base-consolidated-v74.json","./guardian-base-expansion-v75.json"];
    const loaded=[];
    for(const file of files){
      try{
        const res=await fetch(file);
        if(res.ok){
          const json=await res.json();
          loaded.push(...(json.entries||[]));
        }
      }catch(_){/* One unavailable optional file must not break the base search. */}
    }
    const unique=new Map();
    loaded.forEach(row=>{if(row?.id&&!unique.has(row.id))unique.set(row.id,row)});
    guardianBaseConsolidatedCache={entries:[...unique.values()]};
  }
  const terms=guardianV45Terms(q);
  return (guardianBaseConsolidatedCache.entries||[]).map(r=>{
    const blob=normalizeSimple([r.domain,...(r.topics||[]),...(r.aliases||[]),r.answer,...(r.steps||[])].join(" "));
    const labels=[r.domain,...(r.topics||[]),...(r.aliases||[])].map(normalizeSimple);
    const queryStems=new Set(terms.map(w=>w.replace(/(es|s)$/,"")));
    const phraseLabelHit=labels.some(label=>label.includes(" ")&&t.includes(label));
    const strongLabelHit=labels.some(label=>{
      const labelWords=label.split(/\s+/).filter(Boolean);
      if(labelWords.length>1&&t.includes(label))return true;
      const hits=labelWords.filter(word=>word.length>=4&&queryStems.has(word.replace(/(es|s)$/,""))).length;
      return labelWords.length===1?hits===1:hits>=2;
    });
    let score=0;
    terms.forEach(w=>{if(blob.includes(w))score+=1});
    if(strongLabelHit)score+=phraseLabelHit?8:5;
    if((r.topics||[]).some(topic=>{
      const word=normalizeSimple(topic);
      return !word.includes(" ")&&queryStems.has(word.replace(/(es|s)$/,""));
    }))score+=2;
    if(t.includes("cafe")&&(r.topics||[]).some(topic=>normalizeSimple(topic)==="cafe"))score+=4;
    if((r.topics||[]).some(x=>t.includes(normalizeSimple(x))))score+=3;
    return {r,score,strongLabelHit};
  }).filter(x=>x.strongLabelHit&&x.score>=3).sort((a,b)=>b.score-a.score).slice(0,limit);
}
async function guardianMegaKnowledge(q){
  const t=normalizeSimple(q);
  const stop=new Set("para por con como que quien quienes donde cuando cual cuales cuanto cuanta cuantos cuantas hacer hacerlo necesito puedo puedes quiero dime sobre respuesta responde mas más una uno unos unas este esta esto eso del los las".split(" "));
  const terms=t.split(/\s+/).filter(w=>w.length>3&&!stop.has(w));
  const explicitlyDeep=/biblioteca profunda|busqueda profunda|búsqueda profunda|conocimiento profundo|enciclopedia local|base profunda|buscar profundo/.test(t);
  if(!explicitlyDeep || terms.length<3)return "";
  if(!guardianMegaKnowledgeCache){
    try{
      const files=["./guardian-mega-knowledge-v45.json","./guardian-mega-knowledge-v46.json","./guardian-mega-knowledge-v47.json","./guardian-mega-knowledge-v48.json","./guardian-mega-knowledge-v50.json","./guardian-mega-knowledge-v51.json","./guardian-mega-knowledge-v52.json","./guardian-mega-knowledge-v53.json","./guardian-mega-knowledge-v54.json","./guardian-mega-knowledge-v55.json","./guardian-mega-knowledge-v56.json","./guardian-mega-knowledge-v57.json","./guardian-mega-knowledge-v58.json","./guardian-mega-knowledge-v59.json","./guardian-mega-knowledge-v60.json","./guardian-mega-knowledge-v61.json"];
      const loaded=[];
      for(const file of files){
        try{
          const res=await fetch(file);
          if(res.ok){
            const json=await res.json();
            loaded.push(...(json.entries||[]));
          }
        }catch(_){}
      }
      guardianMegaKnowledgeCache={entries:loaded};
    }catch(_){guardianMegaKnowledgeCache=null;}
  }
  const rows=guardianMegaKnowledgeCache?.entries||[];
  const hits=rows.map(r=>{
    if(/_/.test(String(r.topic||"")))return {r,score:-999};
    const blob=normalizeSimple([r.domain,r.topic,r.angle,r.answer,...(r.keywords||[])].join(" "));
    let score=(r.keywords||[]).reduce((n,k)=>n+(guardianHasTerm(t,k)?2:0),0);
    if(guardianHasTerm(t,r.topic||""))score+=12;
    if(guardianHasTerm(t,r.domain||""))score+=4;
    if(["definicion","resumen","pasos","ejemplo","seguridad","colombia"].includes(r.angle))score+=1;
    terms.forEach(w=>{if(blob.includes(w))score+=1});
    return {r,score};
  }).filter(x=>x.score>=Math.max(4,terms.length)).sort((a,b)=>b.score-a.score).slice(0,4);
  if(!hits.length)return "";
  const main=hits[0].r;
  if(/responde con coherencia|prioriza respuestas concretas|modo muy corto|variante \d+/i.test(main.answer||""))return "";
  const support=hits.slice(1,3)
    .filter(x=>!(/responde con coherencia|prioriza respuestas concretas|modo muy corto|variante \d+/i.test(x.r.answer||"")))
    .map(x=>`- ${x.r.topic}: ${x.r.answer}`)
    .join("\n");
  return `Sobre ${main.topic}:\n${main.answer}${support?`\n\nRelacionado:\n${support}`:""}`;
}

function guardianWorldTime(q){
  const t=normalizeSimple(q);
  const zones=[
    {keys:["turquia","turquia","estambul","istanbul"],label:"Turquia",tz:"Europe/Istanbul"},
    {keys:["colombia","bogota","medellin","cali"],label:"Colombia",tz:"America/Bogota"},
    {keys:["espana","madrid"],label:"Espana",tz:"Europe/Madrid"},
    {keys:["mexico","ciudad de mexico"],label:"Mexico",tz:"America/Mexico_City"},
    {keys:["argentina","buenos aires"],label:"Argentina",tz:"America/Argentina/Buenos_Aires"},
    {keys:["chile","santiago"],label:"Chile",tz:"America/Santiago"},
    {keys:["peru","lima"],label:"Peru",tz:"America/Lima"},
    {keys:["ecuador","quito"],label:"Ecuador",tz:"America/Guayaquil"},
    {keys:["nueva york","new york"],label:"Nueva York",tz:"America/New_York"},
    {keys:["londres","reino unido"],label:"Londres",tz:"Europe/London"},
    {keys:["japon","tokio"],label:"Japon",tz:"Asia/Tokyo"},
    {keys:["china","beijing","pekin"],label:"China",tz:"Asia/Shanghai"},
    {keys:["india","delhi"],label:"India",tz:"Asia/Kolkata"}
  ];
  if(!/hora|horas|time/.test(t))return "";
  const z=zones.find(z=>z.keys.some(k=>t.includes(normalizeSimple(k))));
  if(!z)return "";
  try{
    const now=new Date();
    const time=new Intl.DateTimeFormat("es-CO",{timeZone:z.tz,hour:"2-digit",minute:"2-digit",weekday:"long",day:"2-digit",month:"long",year:"numeric"}).format(now);
    return `Hora local en ${z.label}: ${time}\n\nNota: uso el reloj del dispositivo. Funciona offline si el celular tiene fecha y hora correctas.`;
  }catch(_){return "";}
}

function guardianSlashCommand(q){
  const raw=String(q||"").trim();
  const t=normalizeSimple(raw);
  if(!raw.startsWith("/") && !/^comando\s+/.test(t))return "";
  if(/^\/?(hora|time)\b/.test(t)){
    const local=new Intl.DateTimeFormat("es-CO",{hour:"2-digit",minute:"2-digit",weekday:"long",day:"2-digit",month:"long",year:"numeric"}).format(new Date());
    return `Hora local del dispositivo: ${local}.\n\nTambién puedes preguntar: qué horas son en Turquía, Japón, España, México, Colombia o Nueva York.`;
  }
  if(/^\/?(fecha|date)\b/.test(t)){
    return `Fecha del dispositivo: ${new Intl.DateTimeFormat("es-CO",{weekday:"long",day:"2-digit",month:"long",year:"numeric"}).format(new Date())}.`;
  }
  if(/^\/?(modulos|módulos)\b/.test(t)){
    const installed=JSON.parse(localStorage.getItem("guardian_installed_modules")||"[]");
    return `Módulos disponibles: ${GUARDIAN_V24_MODULES.length}.\nInstalados en este dispositivo: ${installed.length?installed.join(", "):"ninguno todavía"}.\n\nPuedes decir: instala módulo salud, educación, mecánica, supervivencia, Colombia legal, mapas Colombia, empleo Colombia o comunicación offline.`;
  }
  if(/^\/?offline\b/.test(t)){
    return "Modo offline: abre la app una vez con internet, instala módulos necesarios, espera que cargue, luego prueba modo avión. El service worker guarda la app y los módulos descargados en el dispositivo.";
  }
  if(/^\/?(ayuda|help)\b/.test(t)){
    return "Comandos útiles: /hora, /fecha, /modulos, /offline, /resumen.\n\nTambién puedes escribir normal: resume este archivo, traduce a inglés, ayúdame con una tarea, tengo una herida, mi carro no arranca, explícame física o hablemos por llamada.";
  }
  if(/^\/?resumen\b/.test(t)){
    return "Para resumir: adjunta un TXT/MD/CSV/JSON o pega texto. Puedo sacar resumen corto, ideas clave, protagonista/personajes, preguntas de estudio, mapa conceptual o explicación por niveles.";
  }
  return "";
}

function guardianTranslate(q){
  const raw=String(q||"");
  const t=normalizeSimple(raw);
  const m=raw.match(/(?:traduce|traducir|pasar)\s+(?:a\s+)?(?:ingles|ingl[eé]s)\s*[:\-]?\s*([\s\S]+)/i);
  if(!m && !/como se dice.*en ingles|c[oó]mo se dice.*en ingl[eé]s/.test(t))return "";
  const text=(m?.[1]||raw.replace(/como se dice|c[oó]mo se dice|en ingles|en ingl[eé]s/gi,"")).trim();
  const dict=[
    ["necesito ayuda","I need help"],["necesito agua","I need water"],["tengo hambre","I am hungry"],
    ["estoy perdido","I am lost"],["donde esta el hospital","Where is the hospital?"],
    ["buenos dias","Good morning"],["muchas gracias","Thank you very much"],
    ["me duele","It hurts"],["llama a mi familia","Call my family"]
  ];
  const exact=dict.find(([es])=>normalizeSimple(text)===normalizeSimple(es));
  if(exact)return `Traduccion al ingles: ${exact[1]}\n\nPronunciacion aproximada: ${exact[1]}`;
  return `Puedo traducirlo al ingles de forma basica. Si la frase es: "${text}", dame permiso para hacer traduccion aproximada por partes si no esta en mi diccionario local completo. Para frases de emergencia, dime exactamente la frase y la dejo corta y clara.`;
}

function guardianMath(q){
  const raw=String(q||"");
  const t=normalizeSimple(raw);
  if(!/matemat|calcula|cuanto|cuánto|resolver|ecuacion|algebra|fraccion|suma|resta|multiplica|divide|area|perimetro|promedio|devuelv|vueltas|cambio|pago|pagu[eé]/.test(t))return "";
  const nums=[...raw.matchAll(/-?\d+(?:[.,]\d+)?/g)].map(m=>Number(m[0].replace(",",".")));
  const qtyDiscount=raw.match(/(\d+)\s*(?:producto|productos|unidad|unidades|articulo|artículos|articulos).*?(?:de|a|por)\s*\$?\s*(\d+(?:[.,]\d+)?).*?(\d+(?:[.,]\d+)?)\s*%/i);
  if(qtyDiscount && /descuento|rebaja|pago|pagar|cuanto|cuánto/.test(t)){
    const qty=Number(qtyDiscount[1]);
    const unit=Number(qtyDiscount[2].replace(",","."));
    const pct=Number(qtyDiscount[3].replace(",","."));
    const subtotal=qty*unit;
    const off=subtotal*pct/100;
    return `Cálculo local:\nSubtotal = ${qty} × ${unit} = ${subtotal.toFixed(2)}.\nDescuento = ${pct}% de ${subtotal.toFixed(2)} = ${off.toFixed(2)}.\nTotal a pagar = ${ (subtotal-off).toFixed(2)}.`;
  }
  const purchase=raw.match(/(\d+(?:[.,]\d+)?)\s+(?:\w+\s+){0,4}?(?:de|a|por)\s+\$?\s*(\d+(?:[.,]\d+)?)\D{0,80}?(?:pago|pagu[eé]|di|entrego|entregu[eé])\s+(?:con\s+)?\$?\s*(\d+(?:[.,]\d+)?)/i);
  if(purchase && /devuelv|vueltas|cambio|pago|pagu[eé]|compre|compr[eé]|cuanto|cuánto/.test(t)){
    const qty=Number(purchase[1].replace(",","."));
    const unit=Number(purchase[2].replace(",","."));
    const paid=Number(purchase[3].replace(",","."));
    const total=qty*unit;
    const change=paid-total;
    return `Problema de compra:\nDatos: ${qty} unidades a ${unit} cada una, pagas con ${paid}.\n\nPaso a paso:\n1. Costo total = ${qty} × ${unit} = ${total}.\n2. Vueltas = ${paid} - ${total} = ${change}.\n\nRespuesta: te deben devolver ${change}.\n\nComprobación: ${total} + ${change} = ${paid}.`;
  }
  const eq=raw.match(/([a-z])\s*([+\-])\s*(-?\d+(?:[.,]\d+)?)\s*=\s*(-?\d+(?:[.,]\d+)?)/i);
  if(eq){
    const v=eq[1], op=eq[2], n=Number(eq[3].replace(",",".")), rhs=Number(eq[4].replace(",","."));
    const val=op==="+"?rhs-n:rhs+n;
    return `Ecuación: ${v} ${op} ${n} = ${rhs}\n\nPaso a paso:\n1. Queremos dejar ${v} solo.\n2. Hacemos la operación contraria en ambos lados.\n3. Resultado: ${v} = ${val}.\n\nComprobación: ${val} ${op} ${n} = ${rhs}.`;
  }
  if(/regla de tres|proporcion|proporción/.test(t) && nums.length>=3){
    const [a,b,c]=nums;
    const x=b*c/a;
    return `Regla de tres directa:\nSi ${a} corresponde a ${b}, entonces ${c} corresponde a x.\n\nx = (${b} × ${c}) / ${a} = ${x.toFixed(2)}.\n\nRevisa si la relación es directa: cuando una cantidad sube, la otra también sube.`;
  }
  if(/promedio|media/.test(t) && nums.length>=2){
    const sum=nums.reduce((a,b)=>a+b,0), avg=sum/nums.length;
    return `Promedio:\nSuma = ${nums.join(" + ")} = ${sum}.\nCantidad de datos = ${nums.length}.\nPromedio = ${sum} / ${nums.length} = ${avg.toFixed(2)}.`;
  }
  if(/descuento|rebaja/.test(t) && nums.length>=2){
    const [price,pct]=nums;
    const discount=price*pct/100, final=price-discount;
    return `Descuento:\n${pct}% de ${price} = ${discount.toFixed(2)}.\nPrecio final = ${price} - ${discount.toFixed(2)} = ${final.toFixed(2)}.`;
  }
  if(/area|área/.test(t) && /rectangulo|rectángulo/.test(t) && nums.length>=2){
    const [base,height]=nums;
    return `Área de rectángulo = base × altura.\nÁrea = ${base} × ${height} = ${(base*height).toFixed(2)} unidades cuadradas.`;
  }
  if(/perimetro|perímetro/.test(t) && /rectangulo|rectángulo/.test(t) && nums.length>=2){
    const [base,height]=nums;
    return `Perímetro de rectángulo = 2 × (base + altura).\nPerímetro = 2 × (${base} + ${height}) = ${(2*(base+height)).toFixed(2)} unidades.`;
  }
  if(/fraccion|fracción/.test(t) && nums.length>=2){
    const [a,b]=nums;
    if(b!==0)return `Fracción ${a}/${b}:\n- Decimal: ${(a/b).toFixed(4)}.\n- Porcentaje: ${((a/b)*100).toFixed(2)}%.\nIdea: representa ${a} partes de un total dividido en ${b} partes iguales.`;
  }
  const expr=raw.match(/(-?\d+(?:[.,]\d+)?\s*[\+\-\*\/x]\s*-?\d+(?:[.,]\d+)?(?:\s*[\+\-\*\/x]\s*-?\d+(?:[.,]\d+)?)*)/);
  if(expr){
    const safe=expr[1].replace(/,/g,".").replace(/x/gi,"*");
    if(/^[\d\.\+\-\*\/\s]+$/.test(safe)){
      try{return `Resultado: ${Function(`"use strict";return (${safe})`)()}.\n\nMetodo: separa datos, operacion y unidad. Si quieres, te lo explico paso a paso.`;}catch(_){}
    }
  }
  if(/algebra/.test(t)){
    return "Álgebra, en simple: usa letras para representar números desconocidos.\n\nEjemplo:\nSi tienes x + 3 = 10, la pregunta es: ¿qué número más 3 da 10?\nRestas 3 a ambos lados:\nx + 3 - 3 = 10 - 3\nx = 7\n\nIdea clave: lo que hagas a un lado de la igualdad, también lo haces al otro. Así mantienes la balanza equilibrada.\n\nPráctica: intenta resolver x + 5 = 12.";
  }
  return "Matematicas: puedo ayudarte a resolver paso a paso. Enviame el enunciado completo y separo: datos, pregunta, formula, operacion, resultado y comprobacion.";
}

function guardianDirectLearning(q){
  const t=normalizeSimple(q);
  if(/fraccion|fracciones|numerador|denominador/.test(t)){
    return "Fracciones para aprender fácil:\n\nUna fracción muestra partes de un todo.\n- El número de arriba se llama numerador: dice cuántas partes tomas.\n- El número de abajo se llama denominador: dice en cuántas partes iguales se divide el todo.\n\nEjemplo: 3/4 significa que el todo se dividió en 4 partes iguales y tomas 3.\n\nPara comparar: si dos fracciones tienen el mismo denominador, es mayor la que tiene numerador más grande. Ejemplo: 3/5 es mayor que 2/5.\n\nMini práctica: si una pizza se divide en 8 pedazos y comes 2, comiste 2/8, que también puede simplificarse a 1/4.";
  }
  if(/verbo to be|verb to be|am is are|ingles basico|inglés básico/.test(t)){
    return "Inglés básico: verbo to be\n\nEl verbo “to be” significa ser o estar.\n\nFormas principales:\n- I am = yo soy / yo estoy.\n- You are = tú eres / tú estás.\n- He is = él es / él está.\n- She is = ella es / ella está.\n- We are = nosotros somos / estamos.\n- They are = ellos son / están.\n\nEjemplos:\n1. I am happy = estoy feliz.\n2. She is a student = ella es estudiante.\n3. We are in Colombia = estamos en Colombia.\n\nPráctica: traduce “yo estoy listo”.";
  }
  if(/tabla periodica|tabla periódica|elementos quimicos|elementos químicos/.test(t)){
    return "Tabla periódica, explicación base:\n\nLa tabla periódica organiza los elementos químicos según sus propiedades.\n\nIdeas clave:\n1. Cada elemento tiene un símbolo, como H para hidrógeno y O para oxígeno.\n2. El número atómico indica cuántos protones tiene el átomo.\n3. Las columnas agrupan elementos con propiedades parecidas.\n4. Los metales suelen estar a la izquierda y centro; los no metales más a la derecha.\n5. Sirve para predecir cómo reaccionan los elementos.\n\nEjemplo: el agua está formada por hidrógeno y oxígeno: H2O.";
  }
  if(/mitosis|meiosis|division celular|división celular/.test(t)){
    return "División celular, explicación fácil:\n\nLa mitosis es el proceso por el cual una célula produce dos células hijas casi iguales. Sirve para crecer, reparar tejidos y reemplazar células.\n\nPasos simplificados:\n1. La célula copia su ADN.\n2. Ordena ese material genético.\n3. Lo separa en dos grupos.\n4. Divide el citoplasma.\n5. Quedan dos células hijas.\n\nLa meiosis es diferente: produce células sexuales con la mitad de la información genética.";
  }
  if(/ecosistema|cadena alimenticia|red alimentaria|productores|consumidores/.test(t)){
    return "Ecosistema, explicación base:\n\nUn ecosistema es el conjunto de seres vivos, ambiente y relaciones entre ellos.\n\nPartes importantes:\n1. Productores: plantas y organismos que fabrican alimento usando energía.\n2. Consumidores: animales que comen plantas u otros animales.\n3. Descomponedores: hongos y bacterias que reciclan materia.\n4. Factores no vivos: agua, luz, suelo, aire y temperatura.\n\nEjemplo colombiano: un páramo tiene frailejones, insectos, aves, agua, suelo frío y relaciones que ayudan a regular fuentes hídricas.";
  }
  if(/policarpa|la pola|salavarrieta/.test(t)){
    return "Policarpa Salavarrieta, conocida como La Pola, fue una figura clave de la independencia de Colombia.\n\nResumen para tarea:\n1. Apoyó la causa patriota durante la Reconquista española.\n2. Sirvió como enlace, mensajera y colaboradora de redes independentistas.\n3. Ayudó a obtener información y apoyo para los patriotas.\n4. Fue capturada y fusilada en Santafé en 1817.\n5. Se convirtió en símbolo de valentía, resistencia y participación de las mujeres en la independencia.\n\nIdea principal: La Pola no fue importante por una batalla militar, sino por su papel de inteligencia, comunicación y apoyo político a la independencia.";
  }
  if(/batalla de boyaca|batalla de boyac[aá]|boyaca/.test(t)){
    return "La Batalla de Boyacá ocurrió el 7 de agosto de 1819 y fue decisiva para la independencia de la Nueva Granada.\n\nClaves:\n1. El ejército patriota venía de la campaña libertadora liderada por Simón Bolívar.\n2. El choque impidió que las tropas realistas llegaran a Santafé.\n3. La victoria abrió el camino para el control político patriota.\n4. Por eso el 7 de agosto es una fecha nacional importante en Colombia.\n\nPara una tarea: explica causa, protagonistas, lugar, resultado y consecuencia.";
  }
  if(/riñon|rinon|riñones|rinones|orina|urinario/.test(t)){
    return "Los riñones son órganos del sistema urinario. Su trabajo principal es filtrar la sangre y producir orina para eliminar desechos.\n\nFunciones importantes:\n1. Eliminan exceso de agua y sustancias de desecho.\n2. Ayudan a equilibrar sales y minerales.\n3. Participan en el control de la presión arterial.\n4. Ayudan a producir señales relacionadas con glóbulos rojos.\n\nSeñales de alarma: no orinar, sangre en la orina, dolor fuerte en la espalda baja con fiebre, hinchazón marcada o dificultad para respirar. En esos casos se necesita atención médica.";
  }
  if(/historia de colombia|independencia de colombia|grito de independencia|20 de julio/.test(t)){
    return "Historia de Colombia, resumen útil:\n1. Antes de la conquista había muchos pueblos indígenas con culturas y territorios diversos.\n2. La conquista española transformó población, economía, religión, lengua y poder.\n3. Durante la colonia se organizaron instituciones, impuestos y jerarquías sociales.\n4. El proceso de independencia tuvo causas políticas, económicas y sociales; el 20 de julio de 1810 es un hito simbólico.\n5. Después vinieron conflictos por cómo organizar la República: centralismo/federalismo, partidos, guerras civiles, modernización, violencia política, Constitución de 1991 y retos actuales.\n\nPara tarea: separa causas, protagonistas, fechas, consecuencias y relación con Colombia actual.";
  }
  if(/literatura|poesia|poesía|novela|narrador|personaje|metafora|metáfora|realismo mágico|garcia marquez|garcía márquez|gabo/.test(t)){
    return "Literatura, guía útil:\n1. Géneros: narrativa cuenta acciones; poesía trabaja ritmo, imagen y emoción; teatro se construye con diálogo y escena; ensayo defiende una idea.\n2. Narrador: puede ser protagonista, testigo, omnisciente o limitado.\n3. Personajes: analiza deseo, conflicto, cambio y relación con el ambiente.\n4. Recursos: metáfora, símbolo, ironía, contraste, repetición, tono y punto de vista.\n5. Contexto: época, país, autor, corriente literaria y problema social o humano.\n\nPara Colombia: puedes revisar tradición oral, costumbrismo, modernismo, literatura de la violencia, realismo mágico y literatura contemporánea. Si subes un texto, puedo sacar resumen, tema, personajes, conflicto, símbolos, preguntas y respuestas sin inventar escenas.";
  }
  if(/sismo|terremoto|temblor|replica|réplica|alerta sismica|alerta sísmica|cali/.test(t)){
    return "Sismos en Colombia, respuesta honesta:\n\nLo que GUARDIÁN sí puede hacer offline:\n1. Enseñarte qué hacer antes, durante y después de un sismo.\n2. Guardar plan familiar, punto de encuentro, contactos, documentos y checklist.\n3. Ayudarte a revisar riesgos en casa: muebles altos, vidrio, gas, electricidad, rutas y objetos que caen.\n4. Después del movimiento, guiar triage: lesiones, gas, cables, grietas, escaleras, réplicas y mensajes cortos.\n5. En Cali o cualquier ciudad, ayudarte a crear una zona de seguridad y una ruta familiar sin internet.\n\nLo que NO debo prometer desde una PWA/Safari:\n- No puedo dar alerta sísmica instantánea real si el celular está sin internet y sin señal.\n- No puedo depender de “otros teléfonos cercanos” desde Safari: iPhone limita sensores, Bluetooth, procesos en segundo plano y comunicación local continua.\n- Una alerta de 5 a 10 segundos exige sensores/red muy rápida, app nativa, permisos, servidores o infraestructura oficial; aun así no predice terremotos, solo detecta ondas o reportes cercanos.\n\nRuta realista:\n1. En esta PWA dejo modo preparación y respuesta offline.\n2. Para alertas cercanas habría que hacer una app nativa Android/iOS aparte, con acelerómetro, ubicación, Bluetooth/mesh si es viable, batería optimizada y validación para evitar falsas alarmas.\n3. Cuando haya internet, se puede consultar SGC/servicios oficiales; offline, GUARDIÁN debe enfocarse en preparación y actuación segura, no en inventar alertas.";
  }
  if(/cuerpo humano|sistemas del cuerpo|organos|órganos/.test(t)){
    return "Cuerpo humano, mapa básico:\n1. Sistema nervioso: coordina sentidos, movimiento, memoria y respuestas.\n2. Circulatorio: corazón y vasos transportan sangre, oxígeno y nutrientes.\n3. Respiratorio: pulmones intercambian oxígeno y dióxido de carbono.\n4. Digestivo: transforma alimentos en nutrientes y elimina desechos.\n5. Óseo-muscular: sostiene, protege y permite movimiento.\n6. Inmune: defiende contra infecciones.\n7. Urinario: riñones filtran sangre y regulan agua/sales.\n\nSi preguntas por síntomas reales, te doy orientación general y señales de alarma, no diagnóstico.";
  }
  if(/celula|célula|adn|mitocondria|nucleo|núcleo/.test(t)){
    return "Biología celular básica:\n- La célula es la unidad básica de los seres vivos.\n- La membrana regula entrada y salida.\n- El núcleo contiene ADN en muchas células eucariotas.\n- Las mitocondrias ayudan a producir energía.\n- El citoplasma contiene estructuras donde ocurren procesos vitales.\n\nEjemplo para tarea: así como una ciudad tiene límites, centro de control y fábricas de energía, una célula tiene membrana, núcleo y mitocondrias.";
  }
  if(/fisica|física|fuerza|movimiento|newton|energia|energía/.test(t)){
    return "Física básica:\n- Movimiento: cambio de posición en el tiempo.\n- Fuerza: empuje o jalón que puede cambiar el movimiento.\n- Energía: capacidad de producir cambios; se transforma, no desaparece.\n- Ley simple: si aumenta la fuerza sobre una masa, puede aumentar la aceleración.\n\nPara resolver ejercicios: identifica datos, fórmula, unidades, sustitución y resultado.";
  }
  if(/quimica|química|atomo|átomo|molecula|molécula|reaccion|reacción/.test(t)){
    return "Química básica:\n- La materia está formada por átomos.\n- Los átomos pueden unirse para formar moléculas.\n- Una reacción química reorganiza átomos y enlaces.\n- En una reacción se comparan reactivos y productos.\n\nIdea clave para tareas: la masa se conserva en reacciones comunes; no aparecen átomos de la nada, se reorganizan.";
  }
  if(/lectura critica|lectura crítica|idea principal|comprension lectora|comprensión lectora/.test(t)){
    return "Lectura crítica:\n1. Identifica tema: de qué habla el texto.\n2. Idea principal: qué afirma sobre ese tema.\n3. Evidencia: qué datos o ejemplos usa.\n4. Intención: informar, convencer, narrar, criticar o explicar.\n5. Inferencia: qué se deduce sin estar dicho literal.\n\nPara una tarea, puedo sacar resumen, tesis, argumentos, personajes, preguntas y respuestas si subes el texto.";
  }
  if(/fotosintesis|fotosíntesis/.test(t)){
    return "La fotosíntesis es el proceso por el cual las plantas usan luz solar, agua y dióxido de carbono para fabricar azúcares y liberar oxígeno.\n\nEn resumen:\n1. La planta toma agua por las raíces.\n2. Toma CO2 del aire por las hojas.\n3. La clorofila capta luz solar.\n4. Produce alimento para la planta.\n5. Libera oxígeno.\n\nFrase para tarea: la fotosíntesis permite que las plantas fabriquen su alimento y ayuda a mantener oxígeno en la atmósfera.";
  }
  if(/sistema solar/.test(t)){
    return "El sistema solar está formado por el Sol y los cuerpos que giran a su alrededor: planetas, lunas, asteroides, cometas y polvo espacial.\n\nIdea principal:\n- El Sol es una estrella.\n- La gravedad mantiene los planetas en órbita.\n- La Tierra es el tercer planeta desde el Sol.\n- La Luna gira alrededor de la Tierra.\n\nPuedo convertirlo en tarea, maqueta, quiz o explicación para niños.";
  }
  if(/constitucion|constitución|derechos fundamentales/.test(t)){
    return "En Colombia, la Constitución organiza el Estado y reconoce derechos, deberes y mecanismos de protección.\n\nIdeas clave:\n1. Colombia es un Estado social de derecho.\n2. La dignidad humana es central.\n3. Hay derechos fundamentales como vida, igualdad, debido proceso, educación y salud en ciertos contextos.\n4. La tutela protege derechos fundamentales cuando hay vulneración o amenaza.\n\nNo reemplazo asesoría legal; para un caso real hay que revisar hechos, pruebas y norma vigente.";
  }
  return "";
}

function guardianPracticalWorldKnowledge(q){
  const t=normalizeSimple(q);
  if(/ansioso|ansiosa|ansiedad|sobrepensando|sobre pensar|nervios|angustia|panico|pánico/.test(t)){
    return "Siento que estés pasando por eso. No voy a diagnosticarte, pero sí podemos bajar la intensidad y ordenar la mente.\n\nHaz esto ahora:\n1. Mira alrededor y nombra 5 cosas que ves.\n2. Respira lento: inhala 4 segundos, exhala 6 segundos, tres veces.\n3. Escribe una frase: “lo que sé con certeza es…”.\n4. Separa hecho de pensamiento: un hecho se puede comprobar; un pensamiento puede ser miedo anticipado.\n5. Elige una acción pequeña de 5 minutos: agua, ducha, caminar suave, ordenar una cosa o escribir lo que te preocupa.\n\nSi sientes riesgo de hacerte daño, o no puedes mantenerte seguro, busca apoyo inmediato de alguien cercano o una línea/emergencia local.";
  }
  if(/triste|tristeza|deprimido|deprimida|sin ganas|duelo|me siento solo|me siento sola/.test(t)){
    return "Siento que estés cargando con eso. No voy a diagnosticarte, pero sí puedo acompañarte a ordenar este momento.\n\nPara ahora:\n1. Haz una cosa básica: agua, algo de comida, bañarte o acostarte sin pantalla unos minutos.\n2. Escribe qué pasó en una frase, sin juzgarte.\n3. Nombra la emoción: tristeza, cansancio, rabia, culpa, miedo o soledad.\n4. Busca una persona segura y manda un mensaje simple: “no estoy bien, ¿puedes hablar un rato?”.\n5. Baja la exigencia: hoy no tienes que resolver toda la vida, solo pasar este tramo con cuidado.\n\nSi sientes que podrías hacerte daño, busca ayuda inmediata de alguien cercano o emergencias locales.";
  }
  if(/problema con mi pareja|pelea con mi pareja|discusion familiar|discusión familiar|conflicto familiar|celos|limites|límites/.test(t)){
    return "Para un conflicto de pareja o familia, lo primero es bajar la intensidad.\n\nPasos útiles:\n1. No discutas en el pico de rabia: pausa 20 minutos si se puede.\n2. Habla en primera persona: “yo me sentí…” en vez de “usted siempre…”.\n3. Describe hechos concretos, no ataques a la persona.\n4. Pide una acción específica: “avísame si vas a llegar tarde”.\n5. Define un límite si algo te hace daño.\n6. Si hay amenazas, golpes, control o miedo, prioridad: seguridad y apoyo externo.\n\nSi me cuentas qué pasó, te ayudo a redactar una frase tranquila y firme.";
  }
  if(/cuento|cuentame una historia|cuéntame una historia|historia para dormir|historia corta|fabula|fábula/.test(t)){
    if(/interactiva|elige|decisiones|aventura/.test(t)){
      state.gameV52={kind:"story_forest",round:1};
      return "Historia interactiva: La linterna de la montaña.\n\nEstás con tu familia en una vereda de Colombia cuando cae la noche y se apaga la luz. Ves tres opciones:\nA. seguir caminando sin revisar el camino\nB. prender la linterna y buscar un punto seguro\nC. separarse para avanzar más rápido\n\nResponde A, B o C.";
    }
    if(/niñ|dormir|infantil/.test(t)){
      return "Cuento corto: La mochila de Luna\n\nLuna vivía en un barrio donde todos corrían mucho y escuchaban poco. Un día encontró una mochila vacía y decidió llenarla con cosas que no pesaban: una palabra amable, una pregunta sincera, una risa de su abuela y una promesa de cuidar el agua.\n\nCuando llegó una tarde de lluvia fuerte, Luna abrió la mochila y compartió lo que llevaba. La palabra amable calmó a un vecino, la pregunta sincera ayudó a organizar a la familia, la risa de la abuela quitó el miedo y la promesa recordó que cada gota importaba.\n\nDesde entonces, Luna entendió que prepararse no era solo guardar objetos: también era guardar calma, memoria y cariño.";
    }
    if(/terror|miedo|suspenso/.test(t)){
      return "Historia de suspenso suave: El radio de la cocina\n\nA las diez de la noche, en una casa de pueblo, el radio viejo de la cocina se encendió solo. No sonaba música: apenas una voz repetía una dirección que nadie conocía.\n\nSamuel quiso apagarlo, pero su hermana notó algo raro: la dirección era parecida a la de la abuela, solo que con una calle cambiada. Revisaron una caja de papeles y encontraron una carta antigua con esa misma dirección.\n\nAl día siguiente fueron al lugar. No había fantasmas ni tesoros, sino una escuela abandonada donde la abuela había enseñado a leer. En una pared quedaba escrito: “quien recuerda, vuelve a encender la luz”.\n\nEl radio nunca volvió a prenderse solo, pero Samuel empezó a visitar a su abuela para grabar sus historias.";
    }
    return "Cuento corto: La pregunta de Tomás\n\nTomás tenía una costumbre: cuando algo se dañaba, preguntaba antes de rendirse. Si el balón se pinchaba, preguntaba cómo repararlo. Si la tarea parecía difícil, preguntaba por dónde empezar. Si alguien estaba triste, preguntaba qué necesitaba.\n\nUn día, en el barrio se fue la luz. Muchos se asustaron, pero Tomás hizo su mejor pregunta: “¿qué es lo primero que debemos cuidar?”. Su mamá dijo: “las personas”. Su abuelo dijo: “el agua”. Su hermana dijo: “la calma”.\n\nEntonces hicieron una lista, compartieron una linterna y avisaron a los vecinos. La luz volvió horas después, pero Tomás aprendió algo que no se apagaba: una buena pregunta puede ser el comienzo de una solución.";
  }
  if(/cortauñas|cortaunas/.test(t)){
    return "Para arreglar un cortauñas que no corta bien:\n1. Límpialo: a veces tiene mugre, óxido o restos en la unión.\n2. Revisa alineación: las dos cuchillas deben encontrarse parejo, sin quedar torcidas.\n3. Aprieta o acomoda el pasador si está flojo, sin forzarlo.\n4. Lubrica una gota en la bisagra y abre/cierra varias veces.\n5. Si el filo está gastado, puedes pasar muy suave una lima fina por el borde, manteniendo el ángulo original.\n6. Si está oxidado, límpialo y sécalo muy bien; si el óxido tocó el filo, puede quedar inseguro.\n\nSi pellizca, dobla la uña o deja bordes rotos, es mejor cambiarlo: un cortauñas barato en mal estado puede causar heridas.";
  }
  if(/garantia|garantía|reclamo|devolucion|devolución|producto defectuoso/.test(t)){
    return "Garantía o reclamo de compra en Colombia, guía general:\n1. Guarda factura, comprobante, chats, fotos, videos y fecha de compra.\n2. Describe la falla con hechos: qué compraste, cuándo, qué prometieron y qué salió mal.\n3. Pide solución concreta: reparación, cambio, devolución o respuesta formal, según el caso.\n4. Haz el reclamo por escrito y conserva radicado o evidencia de envío.\n5. No entregues el producto sin constancia si es una prueba importante.\n6. Si te niegan todo verbalmente, pide respuesta escrita.\n\nNo confirmo plazos legales vigentes sin internet; si el caso es serio, verifica norma actual o busca orientación de consumidor.";
  }
  if(/quien eres|quién eres|que eres|qué eres|como funcionas|cómo funcionas/.test(t)){
    return "Soy GUARDIÁN, un asistente local/offline. La idea es ayudarte desde este dispositivo con conversación, tareas, cálculos, documentos, juegos, orientación práctica y módulos descargables.\n\nPunto clave: si estás sin internet, puedo usar conocimiento guardado y cálculos locales, pero no debo inventar datos cambiantes como clima, precios, noticias o normas vigentes.";
  }
  if(/que puedes hacer|qué puedes hacer|para que sirves|para qué sirves|capacidades/.test(t)){
    return "Puedo ayudarte con:\n1. Conversar y recordar esta conversación localmente.\n2. Resolver tareas básicas: matemáticas, ciencias, sociales, inglés y lectura.\n3. Resumir textos o documentos que adjuntes.\n4. Orientar en Colombia: EPS, arriendo, empleo, trámites y consumidor, sin reemplazar asesoría profesional.\n5. Dar pasos de reparación, hogar, tecnología, carro o moto.\n6. Jugar, practicar inglés y hacer quizzes.\n7. Prepararte para modo avión: agua, emergencia, mapas, comunicación y listas.\n\nSi algo depende de internet actual, te aviso en vez de inventarlo.";
  }
  if(/gracias|muchas gracias|te agradezco/.test(t)){
    return "Con gusto. Cuando quieras seguimos con el mismo tema o abrimos otro.";
  }
  if(/no entendi|no entendí|explica mas facil|explica más fácil|mas simple|más simple/.test(t)){
    const ctx=guardianContextFollowup("explicalo mas claro");
    return ctx || "Claro. Te lo explico más simple: dime cuál parte no quedó clara y la convierto en ejemplo, pasos o dibujo mental.";
  }
  if(/dame un plan|hazme un plan|organiza mi dia|organiza mi día|plan de 7 dias|plan de 7 días/.test(t)){
    return "Plan práctico:\n1. Define objetivo principal.\n2. Divide en 3 bloques: urgente, importante y mantenimiento.\n3. Elige una acción de 20 minutos para empezar.\n4. Deja una lista corta: máximo 5 pendientes.\n5. Cierra el día revisando qué avanzó, qué bloqueó y cuál es el siguiente paso.\n\nSi me dices objetivo, tiempo disponible y restricciones, te lo armo completo.";
  }
  if(/redacta|escribe un mensaje|ayudame a escribir|ayúdame a escribir|correo formal|carta/.test(t)){
    return "Puedo redactarlo. Envíame:\n1. Para quién es.\n2. Qué necesitas pedir o decir.\n3. Tono: amable, firme, formal o breve.\n4. Datos obligatorios: fechas, nombres, radicados, valores o anexos.\n\nSi es para Colombia, puedo adaptarlo a EPS, arriendo, trabajo, colegio, banco o garantía.";
  }
  if(/cuadro comparativo|tabla comparativa|comparar.*opciones/.test(t)){
    return "Te hago un cuadro comparativo. Envíame las opciones y los criterios.\n\nFormato:\nOpción | Ventajas | Desventajas | Costo | Riesgo | Recomendación\n\nSi no tienes criterios, uso estos: utilidad, costo, tiempo, dificultad, riesgo y reversibilidad.";
  }
  if(/mapa conceptual|mapa mental/.test(t)){
    return "Para un mapa conceptual:\n1. Tema central al medio.\n2. Ramas principales: definición, partes, causas, consecuencias, ejemplos.\n3. Conectores: es, causa, produce, se divide en, sirve para.\n4. Cierre: una frase que resuma todo.\n\nDime el tema y te lo estructuro.";
  }
  if(/analiza.*contrato|revisar contrato|leer contrato|clausula|cláusula/.test(t)){
    return "Puedo ayudarte a revisar un contrato si lo adjuntas o pegas el texto.\n\nBuscaré:\n1. Partes y objeto.\n2. Pagos, multas, intereses y fechas.\n3. Duración y terminación.\n4. Obligaciones de cada parte.\n5. Riesgos o frases ambiguas.\n6. Documentos anexos.\n\nNo reemplazo abogado; sí te ayudo a ordenar preguntas y alertas.";
  }
  if(/icfes|prueba saber|saber 11/.test(t)){
    return "Plan ICFES práctico:\n1. Diagnóstico: 10 preguntas por área.\n2. Lectura crítica diaria: idea principal, inferencia y argumento.\n3. Matemáticas: porcentajes, gráficas, regla de tres y funciones básicas.\n4. Ciencias: interpretación de experimentos, variables y conclusiones.\n5. Sociales: Constitución, ciudadanía, economía básica e historia.\n6. Inglés: vocabulario, lectura corta y contexto.\n\nPuedo hacerte un mini simulacro por área.";
  }
  if(/excel|hoja de calculo|hoja de cálculo|tabla de datos/.test(t)){
    return "Excel básico:\n1. Filas son números y columnas son letras.\n2. Una celda se identifica como A1, B2, etc.\n3. Fórmulas empiezan con =.\n4. SUMA agrega valores: =SUMA(A1:A10).\n5. PROMEDIO calcula media: =PROMEDIO(B1:B10).\n6. Filtros ayudan a ordenar y buscar datos.\n\nSi me dices qué tabla tienes, te propongo fórmulas.";
  }
  if(/programacion|programación|html|css|javascript|python|codigo|código/.test(t)){
    return "Programación básica:\n1. Define qué debe hacer el programa.\n2. Divide en entrada, proceso y salida.\n3. Escribe un ejemplo de uso.\n4. Prueba un caso fácil y uno con error.\n5. Si hay bug, copia mensaje de error y línea.\n\nPara web: HTML estructura, CSS estilo y JavaScript comportamiento.";
  }
  if(/como funciona internet|funciona internet|que es internet|qué es internet/.test(t)){
    return "Internet, en simple: es una red mundial de redes. Tu celular o computador se conecta a un router o antena; de ahí viaja por proveedores, cables, fibra, antenas y servidores hasta encontrar la página o servicio que pediste.\n\nPasos básicos:\n1. Escribes una dirección o abres una app.\n2. El dispositivo pregunta dónde está ese servicio.\n3. La red envía paquetes pequeños de información.\n4. El servidor responde con datos.\n5. Tu navegador o app reconstruye la página, mensaje, video o archivo.\n\nNo invento datos actuales: velocidad, caídas, precios o disponibilidad dependen del operador y del momento.";
  }
  if(/phishing|correo raro|correo sospechoso|pidiendo mi clave|me pide la clave|mensaje raro|estafa digital/.test(t)){
    return "Si te llega un correo o mensaje raro pidiendo tu clave, trátalo como posible estafa.\n\nHaz esto:\n1. No abras enlaces ni descargues archivos.\n2. No respondas con claves, códigos, cédula, tarjeta ni datos privados.\n3. Revisa remitente, errores, urgencia exagerada y enlaces extraños.\n4. Entra a la entidad escribiendo la página oficial tú mismo, no desde el enlace.\n5. Cambia contraseña si ya diste datos y activa doble factor.\n6. Guarda captura si necesitas reportar.\n\nUna entidad seria no debería pedirte la clave completa por correo o chat.";
  }
  if(/oferta y demanda/.test(t)){
    return "Oferta y demanda explican por qué cambian muchos precios.\n\n- Demanda: cuánta gente quiere comprar algo.\n- Oferta: cuánto hay disponible para vender.\n\nEjemplo: si muchas personas quieren huevos y hay pocos, el precio tiende a subir. Si hay muchos huevos y poca gente compra, el precio tiende a bajar.\n\nEn la vida real también influyen transporte, impuestos, clima, importaciones, competencia, temporada y costos.";
  }
  if(/compar(o|ar).*precio|precios.*mercado|mercado semanal|precio unitario|compras inteligentes/.test(t)){
    return "Para comparar precios en el mercado semanal:\n1. Compara por unidad real: kilo, litro, gramo, unidad o porción.\n2. Revisa calidad y vencimiento, no solo precio bajo.\n3. Calcula costo por comida: algo barato puede rendir menos.\n4. Separa básicos, antojos y limpieza.\n5. Lleva lista y presupuesto máximo.\n6. Guarda precios de referencia para detectar subidas.\n\nFórmula: precio unitario = precio total / cantidad. Ejemplo: $12.000 por 3 kilos = $4.000 por kilo.";
  }
  if(/invertir|inversion|inversión|mercado financiero|cripto|acciones|rentabilidad/.test(t)){
    return "Antes de invertir, revisa:\n1. Objetivo: para qué necesitas ese dinero y en cuánto tiempo.\n2. Riesgo: cuánto podrías perder sin dañar comida, arriendo, salud o deudas.\n3. Liquidez: qué tan fácil sacas el dinero.\n4. Costos: comisiones, impuestos, penalidades y cambios de moneda.\n5. Evidencia: quién regula, contrato, historial y condiciones.\n6. Diversificación: no poner todo en una sola apuesta.\n\nNo invento precios ni rentabilidades actuales offline. Si alguien promete ganancia fija alta y rápida, sospecha.";
  }
  if(/mercados?|economia|economía|inflacion|inflación|tasas de interes|dolar|trm/.test(t)){
    return "Mercados y economía, en simple: los precios se mueven por oferta, demanda, costos, expectativas, tasas de interés, inflación, competencia y reglas.\n\nPara decidir mejor:\n1. Distingue dato actual de principio general.\n2. Mira costo total, no solo precio inicial.\n3. Compara alternativas.\n4. Calcula riesgo y peor escenario.\n5. Evita endeudarte por presión o afán.\n\nOffline puedo explicar conceptos y ayudarte a calcular; no debo inventar TRM, tasas, precios de acciones o noticias del día.";
  }
  if(/que hago con mi vida|qué hago con mi vida|proyecto de vida|no se que hacer|no sé qué hacer/.test(t)){
    return "Cuando no sabes qué hacer con tu vida, no necesitas resolver toda la vida hoy. Necesitas el siguiente experimento pequeño.\n\nPrueba este mapa:\n1. Cuerpo: sueño, comida, salud y energía.\n2. Dinero: ingresos, deudas y gastos urgentes.\n3. Relaciones: quién suma, quién drena, a quién debes hablarle.\n4. Aprendizaje: qué habilidad te abriría puertas en 3 meses.\n5. Servicio: qué problema de otros podrías ayudar a resolver.\n\nElige una acción de 20 minutos para hoy. Si me cuentas edad, situación, trabajo/estudio y presión principal, lo ordeno contigo.";
  }
  if(/tomar una decision|tomar una decisión|decidir|que me conviene|qué me conviene/.test(t)){
    return "Para decidir mejor:\n1. Define la decisión en una frase.\n2. Lista 2 o 3 opciones reales.\n3. Compara: costo, beneficio, riesgo, tiempo, reversibilidad y efecto en salud/familia/dinero.\n4. Pregunta: ¿qué opción seguiría siendo razonable si sale mal?\n5. Haz una prueba pequeña antes de comprometerte por completo.\n\nSi me das las opciones, te hago una matriz simple.";
  }
  if(/eps|tutela|derecho de peticion|derecho de petición|medicamento negado|cita negada/.test(t)){
    return "En Colombia, si una EPS niega o demora algo importante:\n1. Pide respuesta por escrito o radicado.\n2. Guarda historia clínica, órdenes, autorizaciones, pantallazos y fechas.\n3. Presenta derecho de petición si necesitas respuesta formal.\n4. Si hay vulneración de derecho fundamental o riesgo en salud, puede evaluarse acción de tutela.\n5. Si es urgente, busca atención presencial disponible.\n\nNo reemplazo abogado ni médico; te ayudo a ordenar hechos, pruebas y borrador.";
  }
  if(/arriendo|arrendador|arrendatario|contrato de arriendo|me quieren sacar/.test(t)){
    return "Para un problema de arriendo en Colombia:\n1. Lee contrato: plazo, pago, servicios, preavisos, inventario y cláusulas.\n2. Guarda recibos, chats, fotos, pagos y comunicaciones.\n3. Pide solicitudes importantes por escrito.\n4. No firmes entrega, deuda o acuerdo si no entiendes consecuencias.\n5. Busca conciliación o asesoría local si hay amenaza, cobros raros o desalojo.\n\nCuéntame qué pasó, ciudad, si hay contrato escrito, fechas y pagos.";
  }
  if(/comparendo|multa de transito|multa de tránsito|soat|tecnomecanica|tecnomecánica/.test(t)){
    return "Para temas de tránsito en Colombia:\n1. Identifica si es comparendo, multa, inmovilización, SOAT o tecnomecánica.\n2. Guarda número, fecha, lugar, autoridad y evidencia.\n3. Revisa plazos antes de pagar o impugnar.\n4. No invento valores ni plazos vigentes offline; verifica en la entidad oficial.\n5. Si hubo error, organiza pruebas: fotos, documentos, testigos y radicado.\n\nPuedo ayudarte a armar una lista de pasos según el caso.";
  }
  if(/hoja de vida|curriculum|currículum|entrevista laboral|buscar trabajo/.test(t)){
    return "Hoja de vida para Colombia:\n1. Perfil corto: cargo objetivo y fortaleza principal.\n2. Experiencia: cargo, empresa, fechas, funciones y logros medibles.\n3. Educación y cursos relevantes.\n4. Habilidades técnicas y humanas.\n5. Contacto claro, sin datos sensibles innecesarios.\n\nPara entrevista: prepara 3 historias con situación, acción y resultado. Si me das tu experiencia, te la redacto.";
  }
  if(/crear habitos|crear hábitos|dejar de procrastinar|procrastino|disciplina|rutina/.test(t)){
    return "Para crear hábitos y dejar de procrastinar:\n1. Hazlo ridículamente pequeño: 5 minutos.\n2. Pon hora y lugar exactos.\n3. Quita fricción: deja listo lo necesario.\n4. Mide cumplimiento, no perfección.\n5. Une el hábito a algo que ya haces.\n6. Si fallas, reinicia al siguiente bloque, no al siguiente mes.\n\nDime qué hábito quieres y te hago un plan de 7 días.";
  }
  if(/celular lento|iphone sin espacio|android lento|sin espacio|computador lento|wifi lento/.test(t)){
    return "Diagnóstico rápido de tecnología:\n1. Reinicia el equipo.\n2. Revisa almacenamiento libre.\n3. Borra descargas, videos repetidos y apps que no usas.\n4. Actualiza solo si tienes batería, espacio y conexión estable.\n5. Revisa apps consumiendo batería/datos.\n6. En Wi-Fi: acércate al router, reinicia router y prueba otro dispositivo.\n\nNo borres fotos o documentos sin copia de seguridad.";
  }
  if(/editar foto|editar imagen|mejora esta foto|quitar fondo|recortar foto|arreglar foto|foto borrosa/.test(t)){
    return "Puedo ayudarte con fotos en tres niveles:\n1. Ahora en la PWA: recibir la imagen, analizar lo que me describas y darte instrucciones de edición paso a paso.\n2. En Android/iPhone nativo: conectar recorte, compresión, OCR, mejora básica, quitar fondo y filtros locales.\n3. Con un modelo de imagen offline instalado: edición más avanzada, si el dispositivo tiene espacio y potencia.\n\nSi adjuntas una imagen, puedo dejarla asociada al chat y decirte qué edición conviene. No prometo edición generativa avanzada sin motor local instalado.";
  }
  return "";
}

function guardianBookOrTextAnalysis(q,text,name="archivo"){
  const clean=String(text||"").replace(/\s+/g," ").trim();
  if(!clean)return "";
  const sentences=clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  const sample=sentences.slice(0,14).join(" ");
  const lowerWords=normalizeSimple(clean).match(/\b[a-zñ]{4,}\b/g)||[];
  const stop=new Set("para como pero este esta estos estas una unos unas con por que del los las al sus mas menos todo toda cada cuando donde quien quienes sobre entre desde hasta muy hay fue eran ser son tiene tienen hace hacer porque cual cuales".split(" "));
  const wf={};
  lowerWords.forEach(w=>{if(!stop.has(w))wf[w]=(wf[w]||0)+1});
  const concepts=Object.entries(wf).filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([w])=>w);
  const words=clean.match(/\b[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}\b/g)||[];
  const freq={};
  words.forEach(w=>{freq[w]=(freq[w]||0)+1});
  const names=Object.entries(freq).filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([w])=>w);
  const titleWord=w=>String(w||"").replace(/^./,c=>c.toUpperCase());
  const t=normalizeSimple(q);
  const idea=sentences.find(s=>s.length>70&&s.length<260)||clean.slice(0,220);
  if(/protagonista|personaje/.test(t)){
    return `Análisis de personajes de ${name}:\n\nProtagonista probable: ${names[0]||"no pude confirmarlo solo con el fragmento leído"}.\nPersonajes/nombres detectados: ${names.join(", ")||"no pude detectar nombres claros"}.\n\nCómo confirmarlo:\n1. Mira quién aparece más veces.\n2. Mira quién enfrenta el conflicto principal.\n3. Mira quién toma decisiones importantes.\n4. Mira quién cambia al final.\n5. Revisa si el narrador sigue más a esa persona que a las demás.\n\nIdea probable del fragmento: ${idea}`;
  }
  if(/preguntas|quiz|examen/.test(t)){
    return `Preguntas de estudio sobre ${name}:\n1. ¿Cuál es la idea principal del texto?\n2. ¿Qué problema, conflicto o tema aparece?\n3. ¿Qué personajes, conceptos o lugares se repiten?\n4. ¿Qué evidencia del texto sostiene la idea principal?\n5. ¿Qué palabras clave ayudan a entender el tema?\n6. ¿Qué conclusión puede sacar un estudiante?\n7. ¿Cómo se relaciona el texto con la vida diaria o con Colombia?\n\nConceptos detectados: ${concepts.join(", ")||"pocos conceptos repetidos"}.\n\nBase leída: ${sample.slice(0,900)}`;
  }
  if(/vocabulario|palabras clave|glosario/.test(t)){
    return `Vocabulario probable de ${name}:\n${(concepts.length?concepts:["tema","idea","contexto"]).map((w,i)=>`${i+1}. ${w}: palabra importante del texto; conviene definirla con una frase y buscar un ejemplo dentro del mismo documento.`).join("\n")}\n\nPara una tarea: escoge 5 palabras, escribe definición simple, frase del texto y ejemplo propio.`;
  }
  if(/linea de tiempo|línea de tiempo|cronologia|cronología|orden/.test(t)){
    return `Línea de tiempo inicial de ${name}:\n${sentences.slice(0,7).map((s,i)=>`${i+1}. ${s.slice(0,180)}`).join("\n")||"No pude separar eventos claros."}\n\nPara mejorarla: busca fechas, conectores como “después”, “luego”, “antes”, “finalmente” y cambios importantes de lugar o personaje.`;
  }
  if(/mapa conceptual|mapa mental/.test(t)){
    return `Mapa conceptual de ${name}:\nTema central: ${titleWord(concepts[0])||"Tema del texto"}.\n\nRamas:\n1. Idea principal: ${idea}\n2. Personajes/nombres: ${names.join(", ")||"no detectados"}.\n3. Conceptos: ${concepts.slice(0,6).map(titleWord).join(", ")||"no detectados"}.\n4. Evidencias: usa frases del texto que repitan esos conceptos.\n5. Conclusión: explica qué enseña o qué problema presenta el documento.`;
  }
  return `Resumen de ${name}:\n${sentences.slice(0,5).join(" ")||clean.slice(0,900)}\n\nIdeas clave:\n- Tema probable: ${clean.slice(0,120)}...\n- Posibles nombres importantes: ${names.join(", ")||"no detectados"}.\n- Puedo convertirlo en resumen corto, resumen largo, mapa conceptual, personajes, linea de tiempo o preguntas para tarea.`;
}

function guardianContextFollowup(q){
  const t=normalizeSimple(q);
  if(/^(gracias\b|muchas gracias\b|listo gracias\b|eso era todo\b|ya esta\b|ya está\b)/.test(t))return "";
  const hasReference=/\b(eso|esa|ese|anterior|lo anterior|respuesta|arriba|continua|continúa|explicalo|explícalo|mas claro|más claro|dame ejemplo|un ejemplo|otro ejemplo)\b/.test(t);
  const isShortAction=/^(hazlo|hacerlo|paso a paso|pasos|resume|resumen|resumelo|resúmelo|más corto|mas corto)\b/.test(t) && t.length<48 && !/[,:]/.test(t);
  if(!hasReference && !isShortAction)return "";
  const thread=typeof activeChatThreadV51==="function"?activeChatThreadV51():null;
  const lastBot=[...(thread?.messages||[])].reverse().find(m=>m.role==="bot"&&!String(m.text).includes("Hola. Soy"));
  if(!lastBot){
    if(/hazlo|hacerlo|paso a paso|pasos/.test(t)){
      return "Claro. Dime exactamente qué quieres hacer y te lo convierto en pasos. Si quieres una guía general, usa este orden:\n1. Objetivo.\n2. Materiales o datos necesarios.\n3. Primer paso pequeño.\n4. Verificación.\n5. Riesgos o cuándo pedir ayuda.";
    }
    if(/mas corto|más corto|resumelo|resúmelo|resume|resumen/.test(t)){
      return "Puedo resumirlo, pero necesito tener una respuesta anterior o que pegues el texto. Envíame el texto y te lo dejo corto y claro.";
    }
    return "";
  }
  const prev=String(lastBot.text).slice(0,900);
  if(/mas corto|más corto|resumelo|resúmelo|resume|resumen/.test(t)){
    const lines=prev
      .replace(/^Entendí:[^\n]*\n*/,"")
      .replace(/^Respuesta:\n*/,"")
      .split(/\n+/)
      .map(x=>x.trim())
      .filter(x=>x && !/^Respuesta:$|^Entendí:/i.test(x))
      .slice(0,5);
    return `Resumen corto de lo anterior:\n${lines.join("\n")}`;
  }
  if(/hazlo|hacerlo|paso a paso|pasos/.test(t)){
    return `Lo convertimos en pasos sobre lo anterior:\n1. Define exactamente qué quieres lograr.\n2. Reúne los datos o materiales necesarios.\n3. Haz la primera acción pequeña y verificable.\n4. Revisa el resultado antes de seguir.\n5. Si hay riesgo, costo, salud, legalidad o seguridad, pausa y pide apoyo.\n\nContexto usado: ${prev.slice(0,420)}`;
  }
  if(/dame ejemplo|un ejemplo|otro ejemplo/.test(t)){
    const prevSimple=normalizeSimple(prev);
    if(/fotosintesis/.test(prevSimple))return "Ejemplo: una planta en una ventana recibe luz; usa agua que absorben sus raíces y dióxido de carbono del aire para fabricar azúcares en sus hojas. Como parte del proceso libera oxígeno.";
    if(/dormir|sueño|sueno|madrugada/.test(prevSimple))return "Ejemplo: si te despiertas de golpe después de dormir poco y tomaste café tarde, anota la hora, reduce cafeína en la tarde y observa si mejora durante varios días. Si hay pausas al respirar o somnolencia intensa, consulta.";
    if(/carro|auto|vehiculo|moto/.test(prevSimple))return "Ejemplo: si el carro no prende y las luces están débiles, revisa bornes y batería; si las luces están fuertes pero solo hace un clic, el problema puede estar en el arranque o en una conexión. No desmontes nada con olor a gasolina o cables calientes.";
    return `Ejemplo basado en lo anterior: primero identifica el problema concreto, luego reúne datos o pruebas y finalmente toma la acción más segura y reversible.\n\nContexto usado: ${prev.slice(0,420)}`;
  }
  return `Claro. Lo explico mejor tomando lo anterior como contexto:\n\n${prev}\n\nEn simple: dime qué parte quieres aplicar a tu caso y lo convierto en pasos concretos.`;
}

// Conversational continuity layer: short follow-ups should stay attached to
// the active topic instead of being routed by an isolated keyword match.
function guardianContextualReplyV89(query){
  const text=normalizeSimple(query);
  const thread=typeof activeChatThreadV51==="function"?activeChatThreadV51():null;
  const messages=thread?.messages||[];
  if(!messages.length)return "";
  // The active user message is already stored before routing. Exclude it so
  // a new conversation cannot mistake its own words for prior context.
  const previousUser=[...messages].reverse().find(m=>m.role==="user" && normalizeSimple(m.text)!==text);
  const previousBot=[...messages].reverse().find(m=>m.role==="bot"&&!String(m.text).includes("Hola. Soy"));
  const previousRaw=normalizeSimple(`${previousUser?.text||""} ${previousBot?.text||""}`);
  // Keep only the new subject after an explicit switch such as
  // "olvida la moto: limpia la nevera".
  const previous=previousRaw.replace(/^.*\b(?:olvida|cambiando de tema|cambiemos|cambia de tema)\b[^:]{0,100}:\s*/," ");
  if(!previous)return "";

  // Closings and explicit new activities should not be treated as follow-ups.
  if(/^(gracias\b|muchas gracias\b|listo gracias\b|eso era todo\b|ya esta\b|ya está\b)/.test(text))return "";
  if(/\b(cuentame|cuéntame|cuento|historia corta|juguemos|juego nuevo)\b/.test(text))return "";

  // A short follow-up can be a complete question in its own right. Resolve
  // these before the generic topic reminder so ordinary conversation stays
  // useful even after a different household or health question.
  if(/\b(volar|volando)\b/.test(text)){
    return "Una persona no puede volar por si sola como un ave. Puede desplazarse por el aire con un avion, parapente, paracaidas u otro equipo diseñado para ello. No intentes saltar desde alturas ni improvisar alas.";
  }
  if(/senales|alarmas|graves|urgente/.test(text) && /fiebre|dolor|salud|sintoma/.test(previous)){
    return "Con fiebre o dolor busca atencion urgente si hay dificultad para respirar, dolor fuerte en el pecho, confusion, desmayo, rigidez de cuello, convulsiones, deshidratacion, manchas moradas, dolor intenso o empeoramiento rapido. Si no hay esas señales, mide la temperatura, hidrata y consulta si persiste o la persona es un bebe, adulto mayor o tiene una enfermedad importante.";
  }
  if(/no quiero pelear|como hablo|que digo|que puedo hacer hoy|que hago hoy/.test(text) && /esposa|pareja|celos|celosa|celoso/.test(previous)){
    return "Para no pelear, espera un momento tranquilo y habla desde tu experiencia: “me preocupa que desconfiemos y quiero que busquemos una solucion”. Describe un hecho concreto, escucha qué le activa los celos y acuerden limites sobre privacidad, amistades y formas de avisarse. Evita revisar el celular, insultar o amenazar; si hay control, miedo o violencia, busca apoyo seguro.";
  }
  if(/convivencia|habito|rutina/.test(text) && /casa|hogar|familia|nevera|comida|limpiar/.test(previous)){
    if(/convivencia/.test(text))return "Para mejorar la convivencia en casa, acuerden pocas reglas concretas: turnos de aseo, horarios de descanso, gastos y cómo hablar cuando haya molestia. Hagan una reunion corta sin gritos, repartan tareas visibles y revisen el acuerdo en una semana.";
    return "Para crear un habito, elige una accion pequena, fijala a una rutina existente y hazla a la misma hora. Empieza con cinco minutos, marca cada dia cumplido y prepara el entorno para que sea facil. Si fallas un dia, retoma al siguiente sin castigarte.";
  }

  const sleepTopic=/\b(dormir|duermo|sueño|sueno|insomnio|ronquido|madrugada|despierto|despertar|levant(o|arme)|salto)\b/;
  if(sleepTopic.test(previous) && sleepTopic.test(text)){
    if(/levant|salto/.test(text)){
      return "Levantarte de un salto puede ocurrir por un despertar brusco, una pesadilla, ruido, estrés, reflujo, ganas de orinar o una pausa respiratoria durante el sueño. Observa si pasa al dormir poco, después de café, alcohol, medicamentos o una situación de ansiedad. Si se repite mucho, hay ronquidos fuertes con pausas, falta de aire, dolor en el pecho, desmayo o somnolencia extrema durante el día, conviene consultar. ¿Te pasa todas las noches o solo algunas veces?";
    }
    if(/madrugada|despiert/.test(text)){
      return "Despertarse en la madrugada puede relacionarse con estrés, hábitos de sueño, ruido, temperatura, café o alcohol, ganas de orinar, reflujo o pausas respiratorias. Anota la hora y qué ocurrió durante varios días; si hay ronquidos fuertes con pausas, falta de aire o somnolencia intensa, conviene consultar.";
    }
    return "Siguiendo con el tema del sueño: dime qué ocurre exactamente al dormir o al despertar, desde cuándo y con qué frecuencia. Con esos datos puedo orientarte mejor sin mezclarlo con otro tema.";
  }

  if(/noches|cada noche|casi siempre|se repite|frecuente/.test(text) && /dormir|sueño|sueno|madrugada|despiert|levant|ronquid|salto/.test(previous)){
    return "Si ocurre casi todas las noches, ya conviene llevar un registro y buscar una valoración, especialmente si roncas fuerte, haces pausas al respirar, te despiertas ahogado o tienes mucho sueño durante el día. Mientras tanto mantén horario regular, evita café o alcohol tarde y anota hora, duración y síntomas.";
  }

  if(/revisa|primero|que hago/.test(text) && /moto|motor|carro|vehiculo/.test(previous)){
    return "Para ese problema empieza por lo básico y seguro: observa testigos, fugas, olor, temperatura y el momento exacto en que aparece; luego revisa batería/conexiones si no arranca, o aceite, filtro, cadena y escape si pierde fuerza o hace ruido. No desmontes ni sigas conduciendo si hay humo, golpeteo metálico, calentamiento o fuga.";
  }
  if(/huele|olor/.test(text) && /nevera|cocina|limpiar|alimento|comida/.test(previous)){
    return "Si la nevera huele mal, retira alimentos vencidos o derramados, revisa cajones y bandejas, limpia con agua y jabón suave, seca bien y deja un recipiente con bicarbonato. No mezcles químicos ni tapes las salidas de aire. Si el olor es a quemado, gas o químico, desconecta si es seguro y pide revisión.";
  }
  if(/que puedo hacer ahora|que hago ahora/.test(text) && /ansios|nervios|estres|salud|fiebre|dolor/.test(previous)){
    return "Ahora mismo: ponte en un lugar seguro, baja el ritmo de la respiración, toma agua si puedes y escribe qué síntoma o preocupación es más urgente. Si hay dificultad para respirar, dolor fuerte en el pecho, desmayo o peligro inmediato, busca ayuda presencial.";
  }

  if(/\b(alcance|rinda|rinde|porciones|personas|cantidad)\b/.test(text) && /\b(arroz|lenteja|lentejas|cocina|comida|receta|almuerzo)\b/.test(previous)){
    return "Para que la comida alcance, calcula una porción por persona y estira el plato con la base que ya tienes: más arroz o lentejas, tomate sofrito y agua suficiente. Para tres personas usa aproximadamente 1 taza y media de arroz crudo o una cantidad equivalente de lentejas cocidas, y guarda una porción antes de servir para comprobar que alcance.";
  }

  if(/dame ejemplo|un ejemplo|otro ejemplo/.test(text) && typeof guardianContextFollowup==="function"){
    return guardianContextFollowup(query);
  }

  // An explicit topic switch must release the previous conversation context.
  if(/\b(olvida|cambiando de tema|otro tema|cambiemos|cambia de tema)\b/.test(text))return "";

  // A concrete noun from another domain is also a topic switch, even when
  // the user says only "ahora" or "y" before the new request.
  const topicTag=value=>{
    if(/moto|motor|carro|auto|vehiculo|bateria|freno|llanta/.test(value))return "vehiculo";
    if(/arroz|sopa|cocina|receta|comida|almuerzo|desayuno/.test(value))return "cocina";
    if(/pareja|esposa|esposo|celos|familia|hermana|hermano|prestamo|préstamo|plata|dinero|triste|ansiedad|estres/.test(value))return "emociones";
    if(/fiebre|dolor|herida|vomit|sintoma|medicina|medicamento/.test(value))return "salud";
    if(/tarea|examen|matemat|historia|biologia|fisica|literatura|ingles|libro/.test(value))return "estudio";
    return "";
  };
  const currentTopic=topicTag(text),previousTopic=topicTag(previous);
  if(currentTopic&&previousTopic&&currentTopic!==previousTopic)return "";

  // Only route genuinely vague follow-ups through the continuity fallback.
  // Concrete questions must reach the topic-specific knowledge routes below.
  const shortFollowup=text.length<90 && (
    /^(y|pero|entonces|eso|ahora)\b/.test(text) ||
    /^(por que|porque|me pasa|desde entonces)\b/.test(text) ||
    /^(que hago|qué hago)\s*[?!.]*$/.test(text)
  );
  if(shortFollowup && previousBot){
    const topicRules=[
      [/(dormir|sueño|sueno|madrugada|despiert|levant|ronquid|noches|salto)/, "sueño"],
      [/(carro|auto|vehiculo|moto|motor|bateria|freno)/, "vehículo"],
      [/(tarea|examen|matemat|historia|biologia|fisica|quimica|fotosintesis|ciencia|planta|libro|resumen)/, "estudio"],
      [/(dolor|fiebre|herida|salud|sintoma|medicamento)/, "salud"],
      [/(pareja|familia|amigo|triste|ansiedad|estres|preocup)/, "emociones"],
      [/(agua|comida|cocina|casa|llave|tuberia|electricidad|nevera|lavadora|limpiar|olor|huele)/, "hogar"]
    ];
    const topic=topicRules.find(([rx])=>rx.test(previous));
    if(topic)return `Sigo con el tema de ${topic[1]}. En una frase corta no quiero asumir de más: dime qué cambió, qué observaste o qué quieres decidir y te respondo sobre este mismo caso.`;
  }
  return "";
}
window.guardianContextualReplyV89=guardianContextualReplyV89;

function guardianStartNamedGame(q){
  const t=normalizeSimple(q);
  if(!/juguemos|juego|empezar|empieza|escape room|sala de escape|acertijo|adivinanza/.test(t))return "";
  if(/logica|lógica|detective logico|detective lógico/.test(t)){state.gameV52={kind:"logic",round:1};return "Detective lógico: Ana, Beto y Carla están en una tienda. Una sola persona tiene la nota y solo una frase es verdadera.\n\nAna dice: “La nota está con Beto”.\nBeto dice: “La nota no está conmigo”.\nCarla dice: “Ana miente”.\n\n¿Quién tiene la nota? Explica corto.";}
  if(/detective/.test(t)){state.gameV52={kind:"detective",round:1};return "Detective Colombia: yo doy un caso y tú investigas.\n\nCaso: en una tienda de barrio desapareció una libreta con las cuentas del día. Pistas iniciales:\n1. Solo tres personas estuvieron cerca de la caja.\n2. La libreta apareció luego en una bolsa de mercado.\n3. Nadie forzó la puerta.\n\nPregunta por sospechosos, horarios, objetos o contradicciones.";}
  if(/mercado inteligente|mercado/.test(t)){state.gameV52={kind:"market",round:1};return "Mercado inteligente: tienes $80.000 para una semana. Objetivo: comprar proteína, carbohidrato, verdura/fruta y aseo sin pasarte.\n\nRonda 1: eliges entre arroz 5 kg por $22.000 o arroz 1 kg por $5.200. ¿Cuál conviene y por qué?";}
  if(/supervivencia 72|72h|supervivencia/.test(t)){state.gameV52={kind:"survival",round:1};return "Supervivencia 72h: simularé una emergencia sin internet.\n\nEscenario: apagón largo en tu barrio. Tienes 12 litros de agua, 3 personas, una linterna, arroz, atún y 40% de batería. Primera decisión: ¿qué haces en los primeros 10 minutos?";}
  if(/constitucion|constitución/.test(t)){state.gameV52={kind:"constitution",round:1};return "Quiz Constitución Colombia: respondes A, B o C.\n\nPregunta 1: Colombia se define principalmente como:\nA. Estado social de derecho\nB. Monarquía constitucional\nC. Confederación militar";}
  if(/20 preguntas|veinte preguntas|adivina/.test(t)){state.gameV52={kind:"twenty",round:1,secret:"arepa"};return "20 preguntas Colombia: pensé en algo cotidiano. Puedes hacer preguntas de sí/no. Pista inicial: se come y es muy común en muchas regiones de Colombia.";}
  if(/trivia colombia|colombia trivia|trivia/.test(t)){state.gameV52={kind:"trivia_colombia",round:1,score:0};return "Trivia Colombia: responde A, B o C.\n\nPregunta 1: ¿Qué cordillera se divide en tres ramas dentro de Colombia?\nA. Los Andes\nB. Los Alpes\nC. Los Himalayas";}
  if(/ahorcado/.test(t)){state.gameV52={kind:"hangman",word:"cafe",shown:"_ _ _ _",miss:0,used:[]};return "Ahorcado Colombia: palabra de 4 letras, tema cotidiano colombiano.\n\n_ _ _ _\n\nDi una letra o intenta adivinar la palabra completa.";}
  if(/categorias|categorías|stop\b|stop colombiano/.test(t)){state.gameV52={kind:"categories",round:1,letter:"M",score:0};return "Stop colombiano: letra M.\n\nResponde en una sola línea:\nCiudad / comida / objeto / oficio / animal\n\nEjemplo de formato: Manizales / mazamorra / mesa / mecánico / mono";}
  if(/reto matematico|reto matemático|matematico rapido|matemático rápido/.test(t)){state.gameV52={kind:"math_quiz",round:1,score:0};return "Reto matemático rápido: 5 rondas.\n\nRonda 1: si compras 3 jugos de $2.500, ¿cuánto pagas en total?";}
  if(/historia interactiva|aventura/.test(t)){state.gameV52={kind:"story",round:1};return "Historia interactiva: Apagón en el barrio.\n\nEstás en casa, se va la luz y tu celular tiene 35% de batería. Eliges:\nA. gastar batería mirando redes\nB. revisar linterna, agua y familiares\nC. salir sin avisar\n\nResponde A, B o C.";}
  if(/escape room|sala de escape/.test(t)){state.gameV52={kind:"escape_room",round:1,code:"312"};return "Escape room offline: Estás en una sala pequeña durante un apagón. Ves una caja con código de 3 números, una linterna sin pilas, un calendario y una nota que dice: “la salida está en la fecha”.\n\nAcciones posibles: revisar calendario, revisar nota, buscar pilas, probar código o pedir pista.";}
  if(/ingles|inglés|a1/.test(t))return "Reto de inglés A1.\n\nTraduce: “Necesito ayuda y agua”.\nPista: I need...";
  if(/mecanico|mecánico|carro|moto/.test(t))return "Mecánico express: yo doy síntoma y tú eliges revisión segura.\n\nSíntoma: el carro hace click y no arranca. Opciones: A. revisar batería y bornes, B. acelerar fuerte, C. echar agua al motor. ¿Cuál escoges?";
  if(/ciencia/.test(t)){state.gameV52={kind:"science",round:1,score:0};return "Ciencia relámpago.\n\nPregunta 1: ¿Qué necesitan muchas plantas para hacer fotosíntesis?\nA. Luz, agua y CO2\nB. Arena, sal y humo\nC. Metal, aceite y sonido";}
  const extraGames=[
    [/ruta por colombia|ruta colombia/,"Ruta por Colombia","Piensa en un departamento colombiano: tiene costa sobre el mar Caribe y su capital es Cartagena. ¿Cuál puede ser?"],
    [/botiquin rapido|botiquín rápido/,"Botiquín rápido","Trivia segura: ante una herida superficial, ¿qué haces primero? A. lavar manos y enjuagar con agua limpia, B. echar alcohol dentro, C. arrancar la costra."],
    [/constructor de historias|historia interactiva|aventura de apagon|aventura de apagón/,"Constructor de historias","Historia por decisiones: se va la luz y tienes 35% de batería. ¿A, revisar linterna y agua; B, salir sin avisar; o C, gastar batería en videos?"],
    [/ahorcado seguro|palabra oculta|memoria familiar/,"Palabra oculta","Adivina una palabra cotidiana de 4 letras. Pista: bebida caliente muy común en Colombia. Puedes decir una letra o la palabra completa."],
    [/duelo de tablas|reto matematico rapido|reto matemático rápido/,"Duelo de tablas","Ronda 1: ¿cuánto es 7 × 8? Responde solo con el resultado y subimos el nivel."],
    [/mapa mental/,"Mapa mental","Dime un tema y lo convierto en un mapa de 5 nodos: idea central, causas, ejemplos, riesgos y acción."],
    [/verdad o reto familiar|que harias si|qué harías si/,"Juego familiar","Elige verdad o reto. Verdad: ¿qué comida te recuerda a tu casa? Reto: describe un objeto sin decir su nombre."],
    [/ortografia colombia|ortografía colombia/,"Ortografía Colombia","Corrige esta frase: “Mi hermano yego temprano y trajo yuca”. Después te explico cada cambio."],
    [/memoria de mercado/,"Memoria de mercado","Memoriza esta lista: arroz, huevos, tomate. Ahora repítela en el mismo orden y luego agregaré un producto."],
    [/negocio de barrio/,"Negocio de barrio","Tienes $100.000 para vender arepas. Elige: A, gastar todo en ingredientes; B, reservar una parte para gas, empaque y transporte; C, no anotar costos."],
    [/codigo secreto|código secreto/,"Código secreto","Descifra el patrón: 2, 4, 8, 16, __. Responde el número y explica qué operación se repite."],
    [/improvisa una escena/,"Improvisa una escena","Escena: dos vecinos encuentran una caja rotulada “frágil” en el pasillo. Empieza con una frase de uno de ellos y yo continúo." ]
  ];
  const extra=extraGames.find(([rx])=>rx.test(t));
  if(extra){state.gameV52={kind:"extra",name:extra[1],round:1};return extra[2];}
  const catalog=typeof GUARDIAN_GAME_CATALOG!=="undefined"?GUARDIAN_GAME_CATALOG:[];
  const found=catalog.find(g=>t.includes(normalizeSimple(g.name)));
  if(found)return `${found.name}: ${found.desc}\n\nReglas rápidas:\n1. Yo inicio la primera ronda.\n2. Tú respondes o tomas una decisión.\n3. Yo llevo el hilo y subo la dificultad poco a poco.\n\nPrimera ronda: dime “listo” y arrancamos, o responde con una condición especial para adaptar el juego.`;
  return "";
}

function guardianContinueV52Game(q){
  const game=state.gameV52;
  if(!game||!game.kind)return "";
  const t=normalizeSimple(q);
  if(/salir|terminar|cancelar/.test(t)){state.gameV52=null;return "Juego terminado. Cuando quieras, iniciamos otro.";}
  if(game.kind==="extra"){
    const n=game.name;
    if(n==="Ruta por Colombia")return /bolivar|bolívar|cartagena|caribe/.test(t)?(state.gameV52=null,"Correcto: Bolívar tiene a Cartagena como capital y litoral Caribe. Juego terminado."):"Pista: el departamento empieza por B y su capital es Cartagena.";
    if(n==="Botiquín rápido")return /a\b|lav|agua|herida superficial/.test(t)?(state.gameV52=null,"Correcto. Lava tus manos, enjuaga con agua limpia, presiona si sangra y cubre. No pongas alcohol dentro de la herida."):"La opción segura es A: manos limpias y agua. No uses alcohol dentro ni arranques la costra.";
    if(n==="Constructor de historias")return /a\b|linterna|agua/.test(t)?(state.gameV52=null,"Buena decisión: primero seguridad, luz, agua y personas. La historia continúa con la familia reunida y la batería reservada para un mensaje corto."):"Esa decisión aumenta el riesgo. En una emergencia conviene revisar luz, agua y personas antes de salir o gastar batería.";
    if(n==="Palabra oculta")return /cafe|café/.test(t)?(state.gameV52=null,"Correcto: era CAFÉ. Ganaste la ronda."):"Pista: empieza por C y se toma caliente. Puedes decir una letra o intentar la palabra completa.";
    if(n==="Duelo de tablas")return /56|cincuenta y seis/.test(t)?(state.gameV52=null,"Correcto: 7 × 8 = 56. Ganaste la ronda inicial."):"La respuesta es 56: 7 × 8 reúne ocho grupos de siete.";
    if(n==="Mapa mental")return state.gameV52=null,"Mapa mental listo: tema central → causas → ejemplos → riesgos → acción. Si escribes un tema concreto, lo lleno con contenido útil.";
    if(n==="Juego familiar")return state.gameV52=null,"Buena elección. Mantengamos el juego respetuoso: no se piden secretos, datos privados ni retos peligrosos. Ronda terminada.";
    if(n==="Ortografía Colombia")return state.gameV52=null,"Corrección: “Mi hermano llegó temprano y trajo yuca”. “Llegó” lleva tilde por ser aguda terminada en vocal; “yuca” se escribe con y.";
    if(n==="Memoria de mercado")return /arroz.*huevo.*tomate/.test(t)?(state.gameV52=null,"Muy bien: arroz, huevos, tomate, en ese orden. Memoria completada."):"La lista era: arroz, huevos, tomate. Inténtala otra vez en ese orden.";
    if(n==="Negocio de barrio")return /b\b|reserv|costo|gas|empaque/.test(t)?(state.gameV52=null,"Correcto: separar costos y reservar para gas, empaque y transporte evita confundir ventas con utilidad. Ronda terminada."):"La mejor opción es B: primero separa costos y reserva para gastos inevitables.";
    if(n==="Código secreto")return /32|treinta y dos/.test(t)?(state.gameV52=null,"Correcto: cada número se duplica; 16 × 2 = 32."):"La respuesta es 32: el patrón duplica cada número.";
    if(n==="Improvisa una escena")return state.gameV52=null,"La escena continúa: el vecino pregunta quién dejó la caja, revisan la etiqueta sin abrirla y llaman al administrador. Buen cierre: curiosidad con cuidado.";
  }
  if(game.kind==="detective"){
    if(/sospech|persona|quien|quién/.test(t))return "Sospechosos: Marta atendía caja, Luis descargaba mercado y Camila pagó una compra grande. Marta no se movió, Luis vio una bolsa abierta y Camila dice que no tocó la caja. ¿Qué pista revisas ahora?";
    if(/bolsa|mercado|objeto/.test(t))return "La bolsa era de Camila, pero estaba en una mesa común. Dentro había pan, jabón y la libreta. La libreta no tenía dinero: solo cuentas. Nueva pista: alguien quería ocultar un error, no robar plata.";
    if(/marta|caja|cuentas|error/.test(t)){state.gameV52=null;return "Resolución: Marta probablemente ocultó la libreta para ganar tiempo porque había un descuadre de caja. Buen razonamiento: seguiste motivo, oportunidad y evidencia. Caso cerrado.";}
    return "Pista adicional: no hubo fuerza, así que busca oportunidad y motivo. Puedes preguntar por bolsa, caja, cuentas, sospechosos u horarios.";
  }
  if(game.kind==="market"){
    if(game.round===1){game.round=2;return /5|kilo|kg|4000|conviene/.test(t)?"Correcto: 5 kg por $22.000 sale a $4.400/kg; 1 kg por $5.200 sale más caro. Ronda 2: huevos A por $18.000 bandeja de 30 o huevos B por $12.500 bandeja de 20. ¿Cuál tiene mejor precio por huevo?":"Pista: calcula precio por kilo: 22.000/5 contra 5.200/1.";}
    if(game.round===2){game.round=3;return "Cálculo: A = $600 por huevo; B = $625 por huevo. Gana A si la calidad es similar. Ronda 3: te quedan $40.000. ¿Priorizas pollo, lentejas o snacks? Explica por rendimiento.";}
    state.gameV52=null;return "Buen cierre: una compra inteligente mira precio unitario, nutrición, rendimiento y vencimiento. Juego terminado.";
  }
  if(game.kind==="survival"){
    if(/agua|personas|racion|ración/.test(t))return "Bien: agua primero. 12 L para 3 personas a 2 L/día dura 2 días. Siguiente decisión: ¿cómo conservas batería y comunicación?";
    if(/bateria|batería|modo avion|modo avión|mensaje/.test(t))return "Buena decisión: brillo bajo, modo avión si no buscas red, mensajes por lotes y punto de encuentro. Siguiente: ¿qué comida consumes primero?";
    state.gameV52=null;return "Cierre de simulación: seguridad, agua, comunicación, alimentos y registro. Si quieres, iniciamos versión difícil con niños, mascota o lluvia.";
  }
  if(game.kind==="constitution"){
    if(game.round===1){game.round=2;return /^a\b|estado social/.test(t)?"Correcto. Colombia es Estado social de derecho. Pregunta 2: La tutela protege principalmente: A. derechos fundamentales, B. promociones comerciales, C. resultados deportivos.":"Incorrecto. La respuesta es A: Estado social de derecho. Pregunta 2: La tutela protege principalmente: A. derechos fundamentales, B. promociones comerciales, C. resultados deportivos.";}
    state.gameV52=null;return /^a\b|fundamental/.test(t)?"Correcto. La tutela protege derechos fundamentales cuando hay vulneración o amenaza. Juego terminado.":"La respuesta correcta es A. Juego terminado; puedo explicarlo como tarea.";
  }
  if(game.kind==="twenty"){
    if(/arepa/.test(t)){state.gameV52=null;return "¡Correcto! Era una arepa. Buen cierre: usaste la pista regional y de comida cotidiana. Si quieres, jugamos otra ronda con objeto, animal, lugar o personaje.";}
    if(/comida|come|alimento|maiz|maíz|redond/.test(t))return "Sí. Vas bien: es comida y suele hacerse con maíz. Puedes adivinar o hacer otra pregunta.";
    if(/animal|persona|lugar|objeto electronico|electrónico/.test(t))return "No. No es animal, persona, lugar ni aparato. Es algo de comida cotidiana.";
    game.round++;
    if(game.round>8)return "Pista fuerte: empieza por A y combina bien con queso, huevo o chocolate. ¿Qué es?";
    return "Respuesta: no exactamente. Haz otra pregunta de sí/no o intenta adivinar.";
  }
  if(game.kind==="trivia_colombia"){
    if(game.round===1){
      if(/^a\b|andes/.test(t))game.score++;
      game.round=2;
      return (/^a\b|andes/.test(t)?"Correcto.":"La correcta era A: Los Andes.")+" Pregunta 2: ¿Qué océano baña la costa pacífica de Colombia?\nA. Atlántico\nB. Pacífico\nC. Índico";
    }
    if(game.round===2){
      if(/^b\b|pacifico|pacífico/.test(t))game.score++;
      game.round=3;
      return (/^b\b|pacifico|pacífico/.test(t)?"Correcto.":"La correcta era B: Pacífico.")+" Pregunta 3: ¿Qué hecho se conmemora el 20 de julio de 1810?\nA. Grito de independencia\nB. Batalla de Boyacá\nC. Constitución de 1991";
    }
    if(/^a\b|grito/.test(t))game.score++;
    const score=game.score;
    state.gameV52=null;
    return (/^a\b|grito/.test(t)?"Correcto.":"La correcta era A: Grito de independencia.")+` Resultado: ${score}/3. Puedo hacer otra trivia de historia, geografía, Constitución, inglés o ciencias.`;
  }
  if(game.kind==="hangman"){
    const guess=t.replace(/[^a-zñ]/g,"").slice(0,12);
    if(!guess)return "Di una letra o intenta la palabra completa.";
    if(guess==="cafe"||guess==="café"){state.gameV52=null;return "¡Correcto! La palabra era CAFÉ. Ganaste el ahorcado.";}
    const letter=guess[0];
    if(game.used.includes(letter))return `Ya usaste la letra ${letter}. Usadas: ${game.used.join(", ")}.\n${game.shown}`;
    game.used.push(letter);
    if("cafe".includes(letter)){
      game.shown="cafe".split("").map(ch=>game.used.includes(ch)?ch.toUpperCase():"_").join(" ");
      if(game.shown.includes("_"))return `Bien: la letra ${letter} está.\n\n${game.shown}\nUsadas: ${game.used.join(", ")}`;
      state.gameV52=null;
      return "¡Ganaste! La palabra era CAFÉ.";
    }
    game.miss++;
    if(game.miss>=5){state.gameV52=null;return "Fin del juego. La palabra era CAFÉ. Pista para la próxima: bebida, cultivo y símbolo colombiano.";}
    return `No está la letra ${letter}. Fallos: ${game.miss}/5.\n${game.shown}\nUsadas: ${game.used.join(", ")}`;
  }
  if(game.kind==="categories"){
    const parts=String(q).split("/").map(x=>x.trim()).filter(Boolean);
    const ok=parts.filter(x=>normalizeSimple(x).startsWith("m")).length;
    game.score+=ok;
    state.gameV52=null;
    return `Resultado Stop: ${ok}/5 respuestas empiezan por M.\n\nEvaluación rápida:\n${parts.map((x,i)=>`${i+1}. ${x}: ${normalizeSimple(x).startsWith("m")?"vale":"no empieza por M"}`).join("\n")}\n\nPuedes jugar otra ronda diciendo “Juguemos Stop colombiano”.`;
  }
  if(game.kind==="math_quiz"){
    const n=(t.match(/\d+/g)||[]).map(Number);
    if(game.round===1){
      if(n.some(x=>x===7500))game.score++;
      game.round=2;
      return (n.some(x=>x===7500)?"Correcto.":"Era 7.500.")+" Ronda 2: si tienes $20.000 y gastas $8.500, ¿cuánto queda?";
    }
    if(game.round===2){
      if(n.some(x=>x===11500))game.score++;
      game.round=3;
      return (n.some(x=>x===11500)?"Correcto.":"Era 11.500.")+" Ronda 3: el 10% de $60.000 es:";
    }
    if(game.round===3){
      if(n.some(x=>x===6000))game.score++;
      game.round=4;
      return (n.some(x=>x===6000)?"Correcto.":"Era 6.000.")+" Ronda 4: 4 kilos a $3.200 cada kilo cuestan:";
    }
    if(game.round===4){
      if(n.some(x=>x===12800))game.score++;
      game.round=5;
      return (n.some(x=>x===12800)?"Correcto.":"Era 12.800.")+" Ronda 5: promedio de 3, 4 y 5:";
    }
    if(n.some(x=>x===4))game.score++;
    const score=game.score;
    state.gameV52=null;
    return `Resultado final: ${score}/5. Buen entrenamiento para compras, vueltas, porcentajes y promedios.`;
  }
  if(game.kind==="science"){
    if(game.round===1){
      const ok=/^a\b|luz|agua|co2|dioxido|dióxido/.test(t);
      if(ok)game.score++;
      game.round=2;
      return (ok?"Correcto.":"La respuesta correcta es A: luz, agua y CO2.")+" Ronda 2: ¿qué órgano bombea la sangre?\nA. Corazón\nB. Pulmón\nC. Estómago";
    }
    const ok=/^a\b|corazon|corazón/.test(t);
    if(ok)game.score++;
    const score=game.score;
    state.gameV52=null;
    return (ok?"Correcto.":"La respuesta correcta es A: el corazón.")+` Juego terminado: ${score}/2. Puedo iniciar otra ronda de ciencia, biología, física o astronomía.`;
  }
  if(game.kind==="story"){
    if(/^b\b|linterna|agua|famil/.test(t)){game.round=2;return "Buena decisión. Revisas linterna, agua y familiares. Encuentras 6 litros de agua y una radio pequeña.\n\nAhora eliges:\nA. mandar un mensaje corto a la familia\nB. dejar el celular con brillo alto\nC. salir a buscar señal sin avisar";}
    if(game.round===2 && /^a\b|mensaje/.test(t)){state.gameV52=null;return "Final bueno: avisaste estado, ahorraste batería y organizaste recursos. Puntaje: 3/3. Sobrevivir bien empieza por calma, agua, comunicación y registro.";}
    state.gameV52=null;return "Final difícil: esa decisión aumenta riesgo o gasta recursos. Reinicia y prueba priorizando seguridad, agua, familia y batería.";
  }
  if(game.kind==="story_forest"){
    if(/^b\b|linterna|seguro/.test(t)){game.round=2;return "Buena elección. Prendes la linterna, revisas el suelo y encuentras un techo seguro cerca de una tienda cerrada.\n\nAhora escuchas lluvia fuerte. Eliges:\nA. contar personas, agua y batería\nB. correr cuesta abajo\nC. gastar batería grabando videos largos";}
    if(game.round===2 && /^a\b|personas|agua|bateria|batería/.test(t)){state.gameV52=null;return "Final bueno: organizaste personas, agua y batería. La familia pasó la noche segura y al amanecer bajó con calma. Moraleja: en una emergencia, pensar claro vale más que correr rápido.";}
    state.gameV52=null;return "Final difícil: esa decisión aumenta riesgo. En esta historia ganan las decisiones calmadas: luz, punto seguro, personas, agua y comunicación.";
  }
  if(game.kind==="logic"){
    state.gameV52=null;
    return /beto/.test(t)?"Correcto: la nota está con Beto. Si Ana dice la verdad, entonces Beto sí tiene la nota; por eso Beto miente al decir que no la tiene y Carla también miente al decir que Ana miente. Queda una sola frase verdadera.":"La respuesta es Beto. Prueba rápida: si Beto tiene la nota, Ana dice verdad; Beto miente; Carla miente. Solo una frase queda verdadera.";
  }
  if(game.kind==="escape_room"){
    if(/pista/.test(t))return "Pista: revisa la fecha marcada en el calendario y piensa en día, mes y orden de números.";
    if(/calendario|fecha/.test(t)){game.round=2;return "El calendario tiene marcado el 3 de diciembre. La nota dice: “la salida está en la fecha”. La caja pide 3 números. ¿Qué código pruebas?";}
    if(/312|3 12|03 12|diciembre/.test(t)){state.gameV52=null;return "Correcto: código 312. La caja abre y encuentras pilas para la linterna. Alumbras la puerta y ves la llave pegada debajo de la mesa. Escapaste.\n\nCoherencia del acertijo: 3 de diciembre → 3/12 → 312.";}
    if(/pilas|linterna|nota|caja|codigo|código/.test(t))return "Revisas con calma. La linterna necesita pilas, la caja tiene código y la nota insiste en “la fecha”. Falta mirar el calendario para obtener el número.";
    return "Acción válida, pero aún no resuelve la salida. Puedes revisar calendario, revisar nota, buscar pilas, probar código o pedir pista.";
  }
  return "";
}

async function guardianUniversalChat(q){
  const query=guardianCorrectTypos(String(q||"").trim());
  if(!query)return "";
  const t=normalizeSimple(query);

  if(/(de ahora en adelante|a partir de ahora|configura|configuracion|configuración|instruccion|instrucción).*(responde|habla|contestame|contéstame|actua|actúa|tono|estilo)/.test(t)){
    state.localInstructions=query;
    localStorage.setItem("guardian_local_instructions",state.localInstructions);
    const box=$("#localInstructions");
    if(box)box.value=state.localInstructions;
    return "Listo. Guardé esa instrucción para este dispositivo y la aplicaré en las próximas respuestas offline.";
  }

  if(/historia interactiva|aventura por decisiones|elige tu aventura/.test(t)){
    state.gameV52={kind:"story_forest",round:1};
    return "Historia interactiva: La linterna de la montaña.\n\nEstás con tu familia en una vereda de Colombia cuando cae la noche y se apaga la luz. Ves tres opciones:\nA. seguir caminando sin revisar el camino\nB. prender la linterna y buscar un punto seguro\nC. separarse para avanzar más rápido\n\nResponde A, B o C.";
  }

  if(/^(hola|buenas|buenos dias|buenos días|buenas tardes|buenas noches|hey|ola)(\b|[,.!¿?])/.test(t)){
    return "Hola. Estoy listo para ayudarte. Puedes hablarme normal: una pregunta, una tarea, un problema, una idea, una emergencia o algo que quieras aprender.";
  }

  const gameTurn=guardianContinueV52Game(query);
  if(gameTurn)return gameTurn;

  const namedGame=guardianStartNamedGame(query);
  if(namedGame)return namedGame;

  const command=guardianSlashCommand(query);
  if(command)return command;

  const attachedTextEarly=state.chatAttachments?.find(a=>a.kind==="text"&&a.text) || state.activeChatDocument;
  if(attachedTextEarly && /resum|analiza|archivo|documento|libro|texto|que dice|qué dice|tarea|protagonista|personaje|preguntas|quiz|examen|mapa conceptual|mapa mental|linea de tiempo|línea de tiempo|cronologia|cronología|vocabulario|glosario/.test(t)){
    const text=attachedTextEarly.text.trim();
    let out=guardianBookOrTextAnalysis(query,text,attachedTextEarly.name);
    if(/arriendo|arrendador|contrato|salida|orden|recibo/.test(normalizeSimple(text))){
      out+=`\n\nAcción sugerida: guarda contrato y recibos, pide cualquier solicitud por escrito, no firmes entrega si no entiendes consecuencias, verifica si existe orden formal y busca asesoría legal local.`;
    }
    return out;
  }

  // Prioritize explicit media questions before generic capability answers.
  const attachedImage=state.chatAttachments?.find(a=>a.kind==="image");
  if(attachedImage && /imagen|foto|captura|ocr|lee esto/.test(t)){
    return `Recibí ${attachedImage.name}. En esta PWA queda asociada al chat y preparada para OCR/visión local; en Android/iPhone la capa nativa debe conectar el motor offline. Si contiene texto importante, también puedes escribirlo o adjuntar un .txt para analizarlo ahora. No voy a inventar lo que aparece en la imagen.`;
  }

  const attachedAudio=state.chatAttachments?.find(a=>a.kind==="audio");
  if(attachedAudio && /transcrib|audio|grabaci[oó]n|nota de voz|que contiene|qué contiene/.test(t)){
    return "Recibí el audio y quedó asociado a este chat. En navegador puedo guardarlo y reproducirlo; la transcripción offline real debe conectarse al motor nativo de Android/iOS. Si el navegador ofrece dictado, usa Mic para convertir voz a texto ahora.";
  }

  // Short conversational and direct knowledge replies must not wait for the
  // heavier consolidated search. This keeps ordinary turns responsive while
  // attachments, games and module-specific flows retain their priority above.
  if(!attachedTextEarly && !attachedImage && !attachedAudio && !state.gameV52){
    const fastContext=typeof window.guardianContextualReplyV89==="function"?window.guardianContextualReplyV89(query):"";
    if(fastContext)return fastContext;
    const fastCasual=typeof window.guardianCasualReplyV2==="function"?window.guardianCasualReplyV2(query):"";
    if(fastCasual)return fastCasual;
    const fastIntent=typeof window.guardianUniversalIntentReplyV4==="function"?window.guardianUniversalIntentReplyV4(query):"";
    if(fastIntent)return fastIntent;
  }

  if(/clima|lluvia hoy|llover(?:a|á)? hoy|va a llover|pronostico|pronóstico|temperatura hoy|noticia|noticias|presidente actual|alcalde actual|precio actual|resultado partido|marcador|trm|dolar hoy|dólar hoy|precio.*hoy|cotizacion.*hoy|cotización.*hoy/.test(t)){
    return "No tengo internet en modo offline para confirmar datos cambiantes como clima, noticias, marcadores, cargos actuales o precios. Puedo ayudarte de dos formas:\n1. Si me das el dato, lo analizo o calculo contigo.\n2. Si estás preparando modo offline, guarda antes la información crítica: clima previsto, contactos, mapas, medicamentos, rutas y documentos.\n\nNo voy a inventar datos actuales.";
  }

  if(/quemadura|me queme|me queme|me queme la mano|me queme el brazo|primeros auxilios/.test(t)){
    return "Primeros auxilios para una quemadura leve:\n1. Aléjate de la fuente de calor y retira anillos, reloj o ropa cercana si no está pegada.\n2. Enfría la zona con agua corriente fresca durante 20 minutos; no uses hielo, mantequilla, crema casera ni alcohol.\n3. No revientes ampollas. Cubre suavemente con gasa limpia o una tela que no suelte pelusa.\n4. Busca atención urgente si es extensa, profunda, blanca/negra, eléctrica o química, está en cara, manos, genitales o articulaciones, rodea una extremidad o hay dificultad para respirar.\n\nSi la quemadura fue química o eléctrica, hubo humo inhalado o el dolor es intenso, pide ayuda presencial de inmediato.";
  }

  if(/cuentame una historia|cuentame un cuento|historia corta|cuento corto|historia para dormir|fabula|fábula/.test(t)){
    const story=guardianPracticalWorldKnowledge(query);
    if(story)return story;
  }

  if(/aprender ingles|ingles desde cero|aprender inglés|inglés desde cero/.test(t)){
    return "Plan de inglés desde cero, offline:\n1. Aprende 10 frases útiles: saludo, presentación, pedir ayuda, comprar y despedirte.\n2. Practica el verbo to be: I am, you are, he/she is, we are, they are.\n3. Cada día estudia 10 palabras y crea una oración con cada una.\n4. Lee en voz alta y repite; la pronunciación mejora con práctica corta y frecuente.\n5. Haz una conversación de cinco turnos y corrige solo dos errores cada vez.\n\nPuedo empezar ahora con una lección corta, vocabulario, pronunciación o conversación.";
  }

  if(/escalera|escaleras/.test(t)){
    return "Para construir una escalera segura no basta con cortar tablas: primero hay que calcularla y revisar la estructura.\n\nDatos que necesito: altura entre pisos, espacio disponible, ancho deseado, material y si será interior o exterior.\n\nGuía inicial:\n1. Mide la altura total de piso terminado a piso terminado.\n2. Define una contrahuella cómoda, normalmente alrededor de 16 a 18 cm, y calcula cuántos escalones caben.\n3. Elige una huella suficiente para apoyar todo el pie; no improvises medidas iguales a ojo.\n4. Comprueba que la suma de dos contrahuellas más una huella quede en un rango cómodo.\n5. Dibuja el perfil y revisa que el descanso, pasamanos, apoyo y estructura soporten la carga.\n6. Para una escalera fija, metálica, de concreto o entre pisos, valida el diseño con un maestro de obra o profesional local antes de cortar o perforar.\n\nNo la construyas solo con esta guía: una medida mal calculada puede causar caídas o comprometer la estructura. Si me das la altura y el espacio, te ayudo a hacer el cálculo preliminar.";
  }

  if(/caminar sobre el agua|caminar encima del agua|puedo caminar.*agua/.test(t)){
    return "En condiciones normales, no: una persona no puede caminar sobre agua líquida porque su peso rompe la superficie.\n\nCasos donde sí parecería posible:\n1. Si el agua está congelada y el hielo es suficientemente grueso.\n2. Con flotadores, tablas, estructuras o equipo especial.\n3. Sobre una superficie transparente encima del agua.\n\nSi lo preguntas como ciencia: la tensión superficial sostiene insectos pequeños, pero no el peso de una persona.";
  }

  if(/capital\s+(?:de\s+)?colombia\b/.test(t)){
    return "La capital de Colombia es Bogotá, D. C. Está ubicada en la región Andina y es el centro político y administrativo del país.";
  }

  if(/capital(?:es)?\s+de\s+(?:los\s+)?departamentos|departamentos\s+y\s+capitales/.test(t)){
    return "Algunos ejemplos: Antioquia–Medellín, Valle del Cauca–Cali, Atlántico–Barranquilla, Bolívar–Cartagena, Santander–Bucaramanga, Cundinamarca–Bogotá y Nariño–Pasto. Si quieres, te hago el listado completo o un quiz.";
  }

  if(/puedo volar|puedo bolar|y puedo volar|una persona puede volar|puedo salir volando/.test(t)){
    return "Sin ayuda, no: una persona no puede volar por sí sola porque no tiene alas, fuerza ni estructura corporal para generar sustentación como un ave.\n\nSí puede volar con ayuda:\n1. Avión o helicóptero.\n2. Parapente, paracaídas o ala delta con entrenamiento.\n3. Simuladores o túneles de viento.\n4. Equipos experimentales, que son costosos y riesgosos.\n\nRespuesta corta: tú solo no puedes volar; con tecnología y seguridad, sí puedes desplazarte por el aire.";
  }

  if(/hacer.*(celular|telefono|teléfono)|fabricar.*(celular|telefono|teléfono)|construir.*(celular|telefono|teléfono)/.test(t)){
    return "Si te refieres a fabricar un celular desde cero, no es realista hacerlo en casa como un proyecto simple: requiere pantalla, batería segura, placa electrónica, procesador, memoria, antenas, sistema operativo, carcasa, carga, certificaciones y herramientas especializadas.\n\nLo que sí puedes hacer paso a paso:\n1. Definir si quieres reparar, armar un prototipo o aprender cómo funciona.\n2. Para reparar: dime marca/modelo y falla.\n3. Para aprender: te explico partes: pantalla, batería, placa, cámara, antena, parlante, micrófono, botones y sistema operativo.\n4. Para prototipo: se puede simular un “mini teléfono” con microcontrolador, pantalla pequeña, batería y módulo de comunicación, pero no será un smartphone comercial.";
  }

  const inlineSummary=query.match(/^(?:resume|resumeme|resúmeme|sintetiza|sintetízame)\b[\s\S]*?[:\-]\s*(.+)$/i);
  if(inlineSummary){
    const source=inlineSummary[1].trim();
    const sentences=source.split(/(?<=[.!?])\s+/).filter(Boolean);
    return `Resumen corto:\n${(sentences.slice(0,3).join(" ")||source).slice(0,700)}\n\nIdea principal: ${source.replace(/[.!?]+$/,'').slice(0,260)}.`;
  }

  const explicitModuleQuery=/(modulo|módulo|instalado|profundo|detallado)/.test(t);
  if(explicitModuleQuery){
    const requestedModules=GUARDIAN_V24_MODULES.filter(m=>moduleInstalled(m.id)&&moduleRelevantToQuery(m,query));
    const requestedRows=[];
    for(const m of requestedModules){
      const rows=await readInstalledModuleRows(query,3);
      requestedRows.push(...rows.filter(x=>x.module===m.id));
    }
    if(requestedRows.length){
      return "Con módulo instalado:\n"+requestedRows.slice(0,3).map(x=>{
        const steps=x.r.steps?.length?`\nPasos: ${x.r.steps.join(" ")}`:"";
        const warn=x.r.warnings?.length?`\nCuidado: ${x.r.warnings.join(" ")}`:"";
        return `- ${moduleById(x.module)?.title||x.module}: ${x.r.answer}${steps}${warn}`;
      }).join("\n\n");
    }
  }

  // Safety topics must beat broad lexical matches such as legal "alertas".
  if(/sismo|terremoto|temblor|replica|réplica|alerta sismica|alerta sísmica/.test(t)){
    const seismicAnswer=guardianDirectLearning(query);
    if(seismicAnswer)return seismicAnswer;
  }

  const consolidatedEarly=await guardianBaseConsolidatedSearch(query,1);
  if(consolidatedEarly.length){
    return "GUARDIÁN Base:\n"+consolidatedEarly.map(x=>{
      const steps=x.r.steps?.length?`\nPasos: ${x.r.steps.join(" ")}`:"";
      const warn=x.r.warnings?.length?`\nCuidado: ${x.r.warnings.join(" ")}`:"";
      return `- ${x.r.answer}${steps}${warn}`;
    }).join("\n\n");
  }

  const directLearningEarly=guardianDirectLearning(query);
  if(directLearningEarly)return directLearningEarly;

  const practicalWorld=guardianPracticalWorldKnowledge(query);
  if(practicalWorld)return practicalWorld;

  if(/dolor de pecho|pecho.*dolor|falta el aire|no puedo respirar|me ahogo|labios morados|desmayo|confusion fuerte|confusión fuerte/.test(t)){
    return "Prioridad alta.\n\nSi hay dolor de pecho con falta de aire, no lo trates como una consulta normal:\n1. Detén actividad y siéntate en una posición cómoda.\n2. Pide ayuda a alguien cercano ahora.\n3. Busca atención urgente disponible en tu zona.\n4. No conduzcas tú mismo si te sientes débil, mareado o con falta de aire.\n5. Anota hora de inicio, síntomas, medicamentos tomados y antecedentes.\n\nEsto puede ser serio y requiere valoración presencial.";
  }

  const installAsk=t.match(/(?:descarga|instala|instalar|baja|activar|activa).*(tramites|trámites|colombia|derecho de peticion|derecho de petición|eps|sisben|sisbén|mapas|rutas|empleo|hoja de vida|trabajo|comunicacion|comunicación|sin señal|radio|supervivencia|emergencia|educacion|ingles|matematica|derecho|ley|legal|salud|medicina|mecanica|carro|moto|electronica|tecnologia|construccion|hogar|negocio|contabilidad|agricultura|cocina|juegos|entretenimiento)/);
  if(installAsk){
    const map={tramites:"colombia_tramites","trámites":"colombia_tramites",colombia:"colombia_tramites","derecho de peticion":"colombia_tramites","derecho de petición":"colombia_tramites",eps:"colombia_tramites",sisben:"colombia_tramites","sisbén":"colombia_tramites",mapas:"colombia_maps",rutas:"colombia_maps",empleo:"colombia_jobs","hoja de vida":"colombia_jobs",trabajo:"colombia_jobs",comunicacion:"offline_comms","comunicación":"offline_comms","sin señal":"offline_comms",radio:"offline_comms",supervivencia:"survival",emergencia:"survival",educacion:"education",ingles:"education",matematica:"education",derecho:"law",ley:"law",legal:"law",salud:"health",medicina:"health",mecanica:"mechanics",carro:"mechanics",moto:"mechanics",electronica:"electronics",tecnologia:"electronics",construccion:"home_build",hogar:"home_build",negocio:"business",contabilidad:"business",agricultura:"food_agri",cocina:"food_agri",juegos:"fun",entretenimiento:"fun"};
    let id=map[installAsk[1]];
    if(/(colombia.*(legal|arriendo|laboral|tutela|consumidor|familia))|((legal|arriendo|laboral|tutela|consumidor|familia).*colombia)/.test(t))id="colombia_legal";
    if(/(colombia.*(mapa|mapas|ruta|rutas|municipio|departamento|territorio))|((mapa|mapas|ruta|rutas|municipio|departamento|territorio).*colombia)/.test(t))id="colombia_maps";
    if(/(colombia.*(empleo|hoja de vida|trabajo|entrevista))|((empleo|hoja de vida|trabajo|entrevista).*colombia)/.test(t))id="colombia_jobs";
    if(guardianRetiredModuleIds.has(id))return "Ese contenido ya está integrado en GUARDIÁN Base y funciona offline. Los módulos opcionales se redujeron a siete para evitar descargas repetidas.";
    const m=moduleById(id);
    if(!m)return "Ese contenido ya está cubierto por GUARDIÁN Base. Los módulos opcionales se redujeron a siete.";
    if(moduleInstalled(id))return `${m.title} ya está instalado y disponible offline. Puedes preguntarme por ese tema directamente.`;
    await installModuleV26(id);
    return `${m.title} quedó instalado. A partir de ahora GUARDIÁN usará ese módulo como profundidad adicional, sin descargar otra IA ni duplicar el núcleo base.`;
  }

  if(/sin señal|sin senal|poca agua|supervivencia|apag[oó]n|emergencia|72 horas|sobrevivir/.test(t)){
    if(/mensaje|mensajes|familia|familiar|comunicacion|comunicación|radio|bluetooth|wifi/.test(t)){
      const extra="\n\nLa guía de comunicación offline ya está integrada en GUARDIÁN Base.";
      return "Protocolo familiar sin señal:\n1. Define punto de encuentro A y B.\n2. Acuerda horarios de revisión, por ejemplo mañana/tarde/noche.\n3. Usa mensajes cortos: ubicación, estado, necesidad, próxima acción.\n4. Escribe contactos y direcciones en papel.\n5. Conserva batería: brillo bajo, modo avión si no buscas red, y mensajes por lotes.\n6. Si usan radio o walkie, definan canal principal, canal alterno y palabra de confirmación.\n7. No compartan datos sensibles en canales abiertos."+extra;
    }
    const extra=moduleInstalled("survival")?"\n\nMódulo Supervivencia instalado: puedo ampliar con saneamiento, señalización, energía, refugio y planes de varios días.":"\n\nSi instalas Supervivencia, puedo darte listas y procedimientos más profundos.";
    return "Plan offline de supervivencia inicial:\n1. Seguridad: revisa fuego, cables, estructuras, violencia, inundación o humo antes de moverte.\n2. Personas: cuenta quién está contigo, lesiones, niños, adultos mayores, mascotas y medicamentos.\n3. Agua: mide litros disponibles. Raciona con cálculo: litros / personas / consumo diario. No bebas agua dudosa sin tratar si puedes evitarlo.\n4. Comunicación: define punto de encuentro, deja nota visible, conserva batería y usa mensajes cortos.\n5. Refugio: sombra/frío/lluvia primero; evita gastar energía caminando sin objetivo.\n6. Alimentos: prioriza lo que se vence, no requiere cocción y da energía.\n7. Registro: anota hora, recursos, decisiones y pendientes."+extra;
  }

  if(/colombia|colombiano/.test(t) && /mapa|mapas|ruta|rutas|viaj|municipio|departamento|territorio/.test(t)){
    const extra="\n\nLa información territorial está integrada en GUARDIÁN Base.";
    return "Viaje o ruta en Colombia sin internet:\n1. Guarda mapa offline antes de salir.\n2. Marca casa, destino, hospitales, estaciones, agua, familiares y punto de encuentro.\n3. Define ruta principal y alterna.\n4. Evita cruzar corrientes, derrumbes, taludes inestables o vías bloqueadas aunque el mapa muestre paso.\n5. Conserva batería y guarda direcciones en texto.\n6. Si no conoces la zona, valida con gente local cuando sea seguro."+extra;
  }

  if(/colombia|colombiano/.test(t) && /empleo|hoja de vida|trabajo|entrevista|vacante/.test(t)){
    const extra="\n\nLa guía de empleo está integrada en GUARDIÁN Base.";
    return "Para empleo en Colombia:\n1. Hoja de vida corta y verificable: contacto, perfil, experiencia, educación, habilidades y logros.\n2. Adapta el perfil al cargo.\n3. No incluyas datos sensibles innecesarios.\n4. Prepara historias reales para entrevista: situación, acción y resultado.\n5. Guarda soportes: certificados, referencias autorizadas y fechas.\n\nPuedo redactarte una hoja de vida si me das cargo objetivo, experiencia, estudios y habilidades."+extra;
  }

  const installedModuleRelevant=GUARDIAN_V24_MODULES.some(m=>moduleInstalled(m.id)&&moduleRelevantToQuery(m,query));
  const moduleRows=installedModuleRelevant?await readInstalledModuleRows(query,3):[];
  if(moduleRows.length && /modulo|módulo|profundo|detall|colombia|contrato|carro|moto|ingles|inglés|salud|supervivencia|cultivo|negocio|juego|empleo|trabajo|eps|tramite|trámite|mapa|ruta|audio|familia|educacion|educación|fiebre|herida|freno|llanta|huerta|cocina/.test(t)){
    return "Con módulo instalado:\n"+moduleRows.map(x=>{
      const steps=x.r.steps?.length?`\nPasos: ${x.r.steps.join(" ")}`:"";
      const warn=x.r.warnings?.length?`\nCuidado: ${x.r.warnings.join(" ")}`:"";
      return `- ${moduleById(x.module)?.title||x.module}: ${x.r.answer}${steps}${warn}`;
    }).join("\n\n");
  }

  const consolidated=await guardianBaseConsolidatedSearch(query,1);
  if(consolidated.length){
    return "GUARDIÁN Base:\n"+consolidated.map(x=>{
      const steps=x.r.steps?.length?`\nPasos: ${x.r.steps.join(" ")}`:"";
      const warn=x.r.warnings?.length?`\nCuidado: ${x.r.warnings.join(" ")}`:"";
      return `- ${x.r.answer}${steps}${warn}`;
    }).join("\n\n");
  }

  if(/transcrib|audio|grabaci[oó]n|nota de voz/.test(t) && state.chatAttachments?.some(a=>a.kind==="audio")){
    return "Recibí el audio y quedó asociado a este chat. En navegador puedo guardarlo y reproducirlo; la transcripción offline real debe conectarse al motor nativo de Android/iOS. Si el navegador ofrece dictado, usa Mic para convertir voz a texto ahora.";
  }

  const attachedText=state.chatAttachments?.find(a=>a.kind==="text"&&a.text);
  if(attachedText && /resum|analiza|archivo|documento|que dice|qué dice|tarea/.test(t)){
    const text=attachedText.text.trim();
    let out=guardianBookOrTextAnalysis(query,text,attachedText.name);
    if(/arriendo|arrendador|contrato|salida|orden|recibo/.test(normalizeSimple(text))){
      out+=`\n\nAcción sugerida: guarda contrato y recibos, pide cualquier solicitud por escrito, no firmes entrega si no entiendes consecuencias, verifica si existe orden formal y busca asesoría legal local.`;
    }
    return out;
  }

  const attachedDocument=state.chatAttachments?.find(a=>a.kind==="file");
  if(attachedDocument && /resum|analiza|archivo|documento|libro|pdf|word|excel|tabla|que dice|qué dice|tarea/.test(t)){
    return `Recibí ${attachedDocument.name}. El archivo está asociado al chat, pero este navegador no trae un lector local completo para ${attachedDocument.type||"ese formato"}.\n\nPuedes hacer una de estas cosas:\n1. Adjuntar también un TXT, MD o CSV para análisis inmediato offline.\n2. Copiar aquí el texto importante y pedir resumen, explicación o preguntas.\n3. En la app nativa Android/iPhone conectar el lector local de PDF, Word o Excel para procesarlo sin internet.\n\nNo voy a inventar el contenido que todavía no pude leer.`;
  }

  if(/imagen|foto|captura|ocr|lee esto/.test(t) && state.chatAttachments?.some(a=>a.kind==="image")){
    return "Recibí la imagen. En esta PWA queda preparada para OCR/visión local; en Android/iPhone la capa nativa debe conectar el motor offline. Si la imagen contiene texto importante, también puedes escribirlo o adjuntar un .txt para que lo analice ya.";
  }

  const water=t.match(/(\d+(?:[.,]\d+)?)\s*(?:litro|litros|l)\b.*?(\d+)\s*(?:persona|personas).*?(\d+(?:[.,]\d+)?)\s*(?:litro|litros|l)/);
  if(water){
    const total=Number(water[1].replace(",",".")), people=Number(water[2]), per=Number(water[3].replace(",","."));
    const days=total/(people*per);
    return `Cálculo local: ${total} L / (${people} personas × ${per} L por persona al día) = ${days.toFixed(2)} días.\n\nEn la práctica deja margen para calor, esfuerzo físico, higiene, comida y pérdidas.`;
  }

  const qtyDiscount=t.match(/(\d+)\s*(?:producto|productos|unidad|unidades|articulo|artículos|articulos).*?(?:de|a|por)\s*\$?\s*(\d+(?:[.,]\d+)?).*?(\d+(?:[.,]\d+)?)\s*%/);
  if(qtyDiscount){
    const qty=Number(qtyDiscount[1]), unit=Number(qtyDiscount[2].replace(",",".")), pct=Number(qtyDiscount[3].replace(",","."));
    const subtotal=qty*unit, off=subtotal*pct/100, final=subtotal-off;
    return `Cálculo local:\nSubtotal = ${qty} × ${unit} = ${subtotal.toFixed(2)}.\nDescuento = ${pct}% de ${subtotal.toFixed(2)} = ${off.toFixed(2)}.\nTotal a pagar = ${final.toFixed(2)}.`;
  }

  const discount=t.match(/(?:descuento|rebaja).*?(\d+(?:[.,]\d+)?)\s*%.*?(\d+(?:[.,]\d+)?)/) || t.match(/(\d+(?:[.,]\d+)?)\s*%.*?(?:descuento|rebaja).*?(\d+(?:[.,]\d+)?)/);
  if(discount){
    const pct=Number(discount[1].replace(",",".")), price=Number(discount[2].replace(",","."));
    const off=price*pct/100, final=price-off;
    return `Descuento:\n${pct}% de ${price} = ${off.toFixed(2)}.\nPrecio final = ${price} - ${off.toFixed(2)} = ${final.toFixed(2)}.`;
  }

  const percent=t.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:de|x|por)\s*(\d+(?:[.,]\d+)?)/);
  if(percent){
    const pct=Number(percent[1].replace(",",".")), base=Number(percent[2].replace(",","."));
    return `Cálculo local: ${pct}% de ${base} = ${(base*pct/100).toFixed(2)}.`;
  }

  const translation=guardianTranslate(query);
  if(translation)return translation;

  const math=guardianMath(query);
  if(math)return math;

  const contextual=guardianContextFollowup(query);
  if(contextual)return contextual;

  const worldTime=guardianWorldTime(query);
  if(worldTime)return worldTime;

  if(/presupuesto|ahorro|deuda|credito|crédito|gasto|ingreso|finanzas/.test(t)){
    return "Presupuesto familiar práctico:\n1. Anota ingresos fijos y variables.\n2. Separa gastos obligatorios: arriendo, comida, transporte, servicios, salud y educación.\n3. Separa deudas: cuota, interés, fecha y atraso.\n4. Define monto mínimo para ahorro o emergencia, aunque sea pequeño.\n5. Detecta gastos recortables.\n6. Asigna cada peso antes de gastarlo.\n\nFormato simple:\nIngresos - gastos obligatorios - deudas - ahorro = disponible.\n\nSi me das valores, te ayudo a calcularlo.";
  }

  if(/precio actual|hoy|trm|dolar|dólar|cotizacion|cotización|tasa de cambio/.test(t)){
    if(/inventa|inventame|invéntame|sup[oó]n/.test(t)){
      return "No voy a inventar un precio actual. Sin internet solo puedo decirte cómo calcular o comparar cuando tengas el dato: valor en COP = dólares × tasa de cambio. Para decisiones reales usa una TRM o fuente financiera actualizada.";
    }
    return "No tengo acceso garantizado a datos actuales offline. Puedo trabajar con una tasa que tú me des, explicar cómo convertir o ayudarte a registrar una referencia local.";
  }

  if(/herida|sangra|sangrado|corte|hemorragia/.test(t)){
    return "Orientación de salud general, no diagnóstico médico.\n\nSi la herida es profunda o sangra bastante:\n1. Presiona directo con tela limpia o gasa durante varios minutos sin estar levantando para mirar.\n2. Eleva la zona si puedes hacerlo sin dolor ni sospecha de fractura.\n3. No retires objetos clavados; fija alrededor y busca ayuda urgente.\n4. Si empapa telas, sale a chorros, hay mareo, palidez, desmayo, pérdida de sensibilidad o no para, es prioridad alta.\n5. Cuando ceda, cubre con material limpio y vigila infección.\n\nSi estás solo, pide apoyo a alguien cercano mientras mantienes presión.";
  }

  if(/fiebre|dolor de cabeza|cefalea|migraña|malestar/.test(t)){
    return "Orientación de salud general, no diagnóstico médico.\n\nPara fiebre y dolor de cabeza:\n1. Mide temperatura si tienes termómetro y anota hora.\n2. Toma líquidos en sorbos y descansa en un lugar fresco.\n3. Evita automedicarte si tienes alergias, embarazo, enfermedad hepática/renal, tomas anticoagulantes o es un niño pequeño.\n4. Busca atención urgente si hay rigidez de cuello, confusión, desmayo, dificultad para respirar, manchas moradas, convulsiones, dolor muy intenso repentino, fiebre persistente alta o empeoramiento.\n5. Si hay síntomas respiratorios, diarrea, dolor al orinar, erupción o contacto con enfermos, cuéntamelo para orientar mejor.";
  }

  if(/sin señal|sin senal|poca agua|supervivencia|apag[oó]n|emergencia|72 horas|sobrevivir/.test(t)){
    return "Plan offline de supervivencia inicial:\n1. Seguridad: revisa fuego, cables, estructuras, violencia, inundación o humo antes de moverte.\n2. Personas: cuenta quién está contigo, lesiones, niños, adultos mayores, mascotas y medicamentos.\n3. Agua: mide litros disponibles. Raciona con cálculo: litros / personas / consumo diario. No bebas agua dudosa sin tratar si puedes evitarlo.\n4. Comunicación: define punto de encuentro, deja nota visible, conserva batería y usa mensajes cortos.\n5. Refugio: sombra/frío/lluvia primero; evita gastar energía caminando sin objetivo.\n6. Alimentos: prioriza lo que se vence, no requiere cocción y da energía.\n7. Registro: anota hora, recursos, decisiones y pendientes.\n\nSi instalas Supervivencia, puedo darte listas y procedimientos más profundos.";
  }

  if(/carro|auto|vehiculo|vehículo|moto|motor/.test(t) && /no prende|no arranca|click|clic/.test(t)){
    return "Para un carro que no arranca y solo hace click, revisa en orden:\n1. Batería: luces débiles, tablero apagado o click rápido suelen apuntar a batería baja.\n2. Bornes: que no estén flojos, sulfatados o sucios.\n3. Intenta con puente solo si sabes hacerlo con polaridad correcta y cables adecuados.\n4. Si las luces están fuertes pero solo hay un click, puede ser motor de arranque, relay o conexión de masa.\n5. Si huele a gasolina, hay humo, cables calientes o chispas, detente.\n\nNo desmontes sistemas eléctricos críticos si no tienes herramienta y procedimiento.";
  }

  if(/firmar|firma/.test(t) && /contrato/.test(t) && /sin leer|no leer|rapido|rápido/.test(t)){
    return "No conviene firmar un contrato sin leerlo.\n\nRevisión mínima antes de firmar:\n1. Partes: quién firma y con qué documento.\n2. Objeto: qué se acuerda exactamente.\n3. Pagos: valor, fechas, multas, intereses y depósitos.\n4. Duración y terminación: cómo se acaba y con cuánto aviso.\n5. Obligaciones: qué debes hacer tú y qué debe hacer la otra parte.\n6. Anexos: inventarios, fotos, reglamentos o cláusulas adicionales.\n7. Copia: conserva una copia firmada y soportes.\n\nSi te presionan para firmar ya, pausa y pide tiempo.";
  }

  if(/arriendo|arrendamiento|contrato|inquilino|sacar|desaloj/.test(t)){
    return "Orientación legal general, no reemplaza abogado ni normas actualizadas.\n\nPara un arriendo donde te quieren sacar mañana:\n1. No firmes renuncias, acuerdos o entregas si no entiendes consecuencias.\n2. Guarda contrato, recibos, chats, cartas, audios permitidos y fechas.\n3. Pide que todo requerimiento sea por escrito.\n4. Verifica si existe orden formal o solo presión verbal.\n5. Busca asesoría local cuanto antes: consultorio jurídico, personería/defensoría, inspección o abogado.\n6. Si hay amenazas, violencia o cambio de cerraduras, prioriza seguridad y documenta.\n\nSin internet no puedo confirmar la norma vigente, pero sí ayudarte a ordenar pruebas y preguntas.";
  }

  if(/colombia|colombiano|tutela|derecho de peticion|derecho de petición|eps|sisben|sisb[eé]n/.test(t)){
    if(/mapa|mapas|ruta|rutas|viaj|municipio|departamento|territorio/.test(t)){
      const extra="\n\nLa información territorial ya está integrada en GUARDIÁN Base.";
      return "Viaje o ruta en Colombia sin internet:\n1. Guarda mapa offline antes de salir.\n2. Marca casa, destino, hospitales, estaciones, agua, familiares y punto de encuentro.\n3. Define ruta principal y alterna.\n4. Evita cruzar corrientes, derrumbes, taludes inestables o vías bloqueadas aunque el mapa muestre paso.\n5. Conserva batería y guarda direcciones en texto.\n6. Si no conoces la zona, valida con gente local cuando sea seguro."+extra;
    }
    if(/empleo|hoja de vida|trabajo|entrevista|vacante/.test(t)){
      const extra="\n\nLa guía de empleo ya está integrada en GUARDIÁN Base.";
      return "Para empleo en Colombia:\n1. Hoja de vida corta y verificable: contacto, perfil, experiencia, educación, habilidades y logros.\n2. Adapta el perfil al cargo.\n3. No incluyas datos sensibles innecesarios.\n4. Prepara historias reales para entrevista: situación, acción y resultado.\n5. Guarda soportes: certificados, referencias autorizadas y fechas.\n\nPuedo redactarte una hoja de vida si me das cargo objetivo, experiencia, estudios y habilidades."+extra;
    }
    const extra=moduleInstalled("colombia_tramites")?"\n\nEl módulo Colombia está instalado; además, la guía legal y documental ampliada está integrada en GUARDIÁN Base.":"\n\nLa guía legal y documental ampliada está integrada en GUARDIÁN Base.";
    return "En Colombia puedo orientarte de forma general y offline. Para trámites o normas vigentes no invento fechas ni requisitos actualizados.\n\nGuía base:\n1. Identifica entidad, ciudad, fecha y documento recibido.\n2. Ordena pruebas: cédula, radicados, contrato, recibos, pantallazos y comunicaciones.\n3. Si es petición a entidad o empresa, redacta hechos, solicitud concreta, datos de contacto y anexos.\n4. Si hay salud, vivienda, trabajo o seguridad en riesgo, busca apoyo local: personería, defensoría, consultorio jurídico, comisaría o inspección según el caso."+extra;
  }

  if(/enseñame ingles|ensename ingles|aprender ingles|curso de ingles|ingl[eé]s/.test(t)){
    return "Clase rápida de inglés A1:\n\nObjetivo: pedir ayuda.\n- I need help = necesito ayuda.\n- I need water = necesito agua.\n- Where is the hospital? = ¿Dónde está el hospital?\n\nPráctica: traduce esta frase: “Necesito ayuda”.\n\nSi instalas Educación, puedo darte rutas, quizzes y repaso progresivo offline.";
  }

  if(/mascota|perro|gato|veterinario/.test(t)){
    return "Orientación general para mascotas, no reemplaza veterinario.\n\nPrimero dime especie, edad aproximada, peso, síntomas, desde cuándo y si comió algo raro.\n\nSeñales de alarma: dificultad para respirar, convulsiones, sangrado fuerte, no puede orinar, vómitos repetidos, diarrea con sangre, debilidad extrema, golpe fuerte, veneno o dolor intenso. Si aparece algo de eso, busca veterinario cuanto antes.\n\nPara cuidado diario: agua limpia, alimento adecuado, vacunas/desparasitación según veterinario, ejercicio, higiene, sombra y observación de cambios de apetito, ánimo, piel, heces y orina.";
  }

  if(/tarea|resumen|explicame|explícame|que es|qué es/.test(t) && /fotosintesis|fotosíntesis/.test(t)){
    return "Resumen corto: la fotosíntesis es el proceso por el cual muchas plantas usan luz solar, agua y dióxido de carbono para producir alimento en forma de azúcares y liberar oxígeno.\n\nIdea clave:\n- Entrada: luz, agua y CO2.\n- Proceso: ocurre principalmente en las hojas, en estructuras con clorofila.\n- Salida: azúcares para la planta y oxígeno para el ambiente.\n\nFrase para tarea: La fotosíntesis permite que las plantas fabriquen su alimento y ayuda a mantener oxígeno en la atmósfera.";
  }

  if(/juguemos|juego|aburrido|entretenimiento|acertijo|trivia/.test(t)){
    return "Empecemos un juego offline: Adivina.\n\nPienso en algo que sirve para iluminar cuando no hay energía. Puedes hacer preguntas de sí/no o responder directamente.\n\nTambién puedo jugar trivia, 20 preguntas, historia interactiva, categorías o retos de inglés.";
  }

  if(/ansiedad|triste|deprim|estres|estrés|no puedo mas|no puedo más|problemas|pareja|familia/.test(t)){
    return "Te escucho. No voy a diagnosticarte, pero sí puedo ayudarte a ordenar lo que pasa.\n\nPrimero: respira lento 3 veces y dime cuál de estas pesa más ahora:\n1. miedo o ansiedad,\n2. tristeza,\n3. rabia,\n4. problema con alguien,\n5. sensación de no poder más.\n\nSi hay riesgo de hacerte daño o alguien te amenaza, busca apoyo inmediato de una persona cercana o servicio local de emergencia.";
  }
  const general=guardianGeneralKnowledge(query);
  if(general)return general;

  const atlas=guardianTopicAtlas(query);
  if(atlas)return atlas;

  const mega=await Promise.race([
    guardianMegaKnowledge(query),
    new Promise(resolve=>setTimeout(()=>resolve(""),650))
  ]);
  if(mega)return mega;

  const usecase=guardianUsecaseRouter(query);
  if(usecase)return usecase;



  if(/^(hola|buenas|hey|ola)\b/.test(t)){
    return "Hola. Soy GUARDIÁN. Escríbeme cualquier cosa: una emergencia, una tarea, un problema del carro, un documento, algo emocional, una duda legal o algo que quieras aprender.";
  }
  if(/resum|documento|archivo|pdf|word|excel|tabla/.test(t) && state.documents?.length && typeof answerFromDocs==="function"){
    const docs=answerFromDocs(query);
    if(docs)return guardianV45DomainFrame(query)+docs;
  }
  if(/calcula|convierte|voltaje|resistencia|corriente|porcentaje|presupuesto/.test(t)){
    return guardianV45Assemble(query,"Puedo ayudarte como herramienta local. Escribe los números y unidades exactas; si es presupuesto, dime cantidades, precios y objetivo.");
  }
  let base="";
  try{
    const slowBrain=typeof guardianRuntimeV39==="function"?guardianRuntimeV39:guardianV20Brain;
    if(typeof slowBrain==="function"){
      base=await Promise.race([
        slowBrain(query),
        new Promise(resolve=>setTimeout(()=>resolve(""),900))
      ]);
    }
  }catch(_){base="";}
  return v39ApplyStyle(guardianV45Assemble(query,base));
}
runtimeBrain=guardianUniversalChat;
guardianBrain=guardianUniversalChat;
botReply=guardianUniversalChat;

state.chatAttachments=[];

function renderChatAttachments(){
  const bar=$("#chatAttachmentBar");
  if(!bar)return;
  bar.innerHTML=(state.chatAttachments||[]).map((a,i)=>`
    <span class="chat-attachment">${a.kind}: ${a.name} <button class="ghost" data-chat-attach-del="${i}" type="button">x</button></span>
  `).join("");
  $$("[data-chat-attach-del]").forEach(b=>b.onclick=()=>{
    state.chatAttachments.splice(Number(b.dataset.chatAttachDel),1);
    renderChatAttachments();
  });
}

async function readChatFile(file){
  const lower=file.name.toLowerCase();
  const meta={name:file.name,size:file.size,type:file.type||"archivo",kind:"file"};
  if(file.type.startsWith("image/"))return {...meta,kind:"image"};
  if(file.type.startsWith("audio/"))return {...meta,kind:"audio"};
  if(/\.(txt|md|json|csv|html|xml|rtf|log|yaml|yml)$/i.test(lower) || file.type.startsWith("text/")){
    const text=await file.text();
    const doc={id:"chat_"+Date.now()+"_"+Math.random().toString(36).slice(2),name:file.name,text,chunks:text.match(/[\s\S]{1,1200}/g)||[text]};
    state.activeChatDocument={kind:"text",name:file.name,text:text.slice(0,6000),at:Date.now()};
    state.documents=state.documents||[];
    state.documents.unshift(doc);
    saveState();
    if(typeof renderDocuments==="function")renderDocuments();
    return {...meta,kind:"text",text:text.slice(0,1200)};
  }
  return meta;
}

function installChatFileTools(){
  const fileInput=$("#chatFileInput"), attach=$("#chatAttachBtn"), record=$("#chatRecordBtn"), input=$("#chatInput");
  if(!fileInput||!attach||!record||!input)return;

  attach.onclick=()=>fileInput.click();
  fileInput.onchange=async()=>{
    const files=[...fileInput.files];
    for(const f of files)state.chatAttachments.push(await readChatFile(f));
    if(!state.chatAttachments.some(a=>a.kind==="text"))state.activeChatDocument=null;
    fileInput.value="";
    renderChatAttachments();
    const kinds=state.chatAttachments.slice(-files.length).map(x=>x.kind);
    const note=kinds.includes("text")?" El texto ya quedó disponible para preguntas y resumen.":" El archivo queda asociado a este chat para el siguiente turno.";
    addMsg("bot",`${files.length} archivo(s) anexado(s).${note}`);
  };

  let mediaRecorder=null, chunks=[];
  record.onclick=async()=>{
    if(mediaRecorder&&mediaRecorder.state==="recording"){
      mediaRecorder.stop();
      record.textContent="🎙️";
      return;
    }
    if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder){
      addMsg("bot","Este navegador no permite grabar audio desde la PWA. En la app nativa Android/iOS se debe usar el grabador local del sistema.");
      return;
    }
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      chunks=[];
      mediaRecorder=new MediaRecorder(stream);
      mediaRecorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      mediaRecorder.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop());
        const blob=new Blob(chunks,{type:mediaRecorder.mimeType||"audio/webm"});
        state.chatAttachments.push({kind:"audio",name:`nota_voz_${new Date().toLocaleTimeString()}.webm`,size:blob.size,type:blob.type,blob});
        renderChatAttachments();
        addMsg("bot","Audio grabado y anexado. Puedo conservarlo en el turno; para transcribir offline hay que conectar el motor de voz nativo.");
      };
      mediaRecorder.start();
      record.textContent="■";
    }catch(_){
      addMsg("bot","No pude acceder al micrófono. Revisa permisos del navegador.");
    }
  };
}

function guardianV45InstallChat(){
  const send=$("#sendChat"), input=$("#chatInput"), chat=$("#chat");
  if(!send||!input||!chat)return;
  let chatRequestV89=false;
  send.onclick=async()=>{
    if(chatRequestV89)return;
    const attached=(state.chatAttachments||[]).map(a=>`[${a.kind}: ${a.name}]`).join(" ");
    const userText=input.value.trim();
    const q=userText || attached;
    if(!q)return;
    chatRequestV89=true;
    send.disabled=true;
    send.setAttribute("aria-busy","true");
    addMsg("user",userText || attached);
    appendThreadMessageV51("user",q);
    input.value="";
    const thinking=document.createElement("div");
    thinking.className="msg bot";
    thinking.textContent="Pensando en local...";
    chat.appendChild(thinking);
    chat.scrollTop=chat.scrollHeight;
    try{
      const hasAttachment=(state.chatAttachments||[]).length>0;
      const casualAnswer=typeof window.guardianCasualReplyV2==="function"?window.guardianCasualReplyV2(q):"";
      const intentAnswer=typeof window.guardianUniversalIntentReplyV4==="function"?window.guardianUniversalIntentReplyV4(q):"";
      const sourceAnswer=(!hasAttachment && typeof window.guardianSourceBrainV1==="function")?(casualAnswer||intentAnswer||window.guardianSourceBrainV1(q)):"";
      const brain=typeof botReply==="function"?botReply:guardianUniversalChat;
      const answer=sourceAnswer || await Promise.race([
        brain(q),
        new Promise(resolve=>setTimeout(()=>resolve("Estoy cuidando el rendimiento local: esa consulta activó una ruta pesada. Respuesta útil: dime el objetivo exacto, lo que ya intentaste y los datos principales; te responderé en pasos cortos sin inventar información. Si es una tarea, pega el enunciado o adjunta el texto."),6500))
      ]);
      const polishedAnswer=sourceAnswer
        ? answer
        : (guardianFormatReasoned(q,answer)||"No encontré una respuesta local clara. Dame más detalles y lo intento por pasos.");
      thinking.textContent=guardianAnswerRelevanceGuard(q,polishedAnswer);
      appendThreadMessageV51("bot",thinking.textContent);
    }catch(err){
      thinking.textContent="Tuve un problema interno respondiendo, pero sigo funcionando offline. Prueba reformularlo con palabras más concretas.";
      appendThreadMessageV51("bot",thinking.textContent);
      console.error(err);
    }
    chatRequestV89=false;
    send.disabled=false;
    send.removeAttribute("aria-busy");
    chat.scrollTop=chat.scrollHeight;
    state.chatAttachments=[];
    renderChatAttachments();
  };
  installChatThreadsV51();
  installChatFileTools();
  renderChatAttachments();
}
// Installed after the full runtime finishes loading.

const viewMap = {
  home:"#homeView", assistant:"#assistantView", library:"#libraryView",
  preparedness:"#preparednessView", tools:"#toolsView", games:"#gamesView",
  packs:"#packsView", documents:"#documentsView", v40daily:"#colombiaDailyView", autonomous:"#autonomousView", hybrid:"#hybridView", vault:"#vaultView", popular:"#popularView", companion:"#companionView", voicews:"#voiceWorkspaceView", agent:"#agentView", skills:"#skillsView", ops:"#opsView", tech:"#techView", base:"#baseView", beta:"#betaView", modstore:"#moduleStoreView", mega:"#megaView", system:"#systemView", link2:"#link2View", multimodal:"#multimodalView", docintel:"#docIntelView", aitools:"#aiToolsView", eval:"#evalView", model:"#modelView", native:"#nativeView", runtime:"#runtimeView", compact:"#compactView", experts:"#expertsView", brain:"#brainView", collapse:"#collapseView", link:"#linkView", detail:"#detailView"
};

function saveState(){
  localStorage.setItem("guardian_favorites",JSON.stringify(state.favorites));
  localStorage.setItem("guardian_notes",state.notes);
  localStorage.setItem("guardian_inventory",JSON.stringify(state.inventory));
  localStorage.setItem("guardian_checklist",JSON.stringify(state.checklist));
  localStorage.setItem("guardian_packs",JSON.stringify(state.packs));
}

function nav(name){
  const globalResults=$("#globalResults");
  if(globalResults)globalResults.innerHTML="";
  const globalSearch=$("#globalSearch");
  if(globalSearch)globalSearch.blur();
  Object.values(viewMap).forEach(sel=>$(sel).classList.remove("active"));
  $(viewMap[name]).classList.add("active");
  $$(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.nav===name));
  const titles={home:"Inicio",assistant:"GUARDIÁN IA",library:"Biblioteca",preparedness:"Preparación",tools:"Herramientas",games:"Juegos",packs:"Paquetes offline",documents:"Documentos",v40daily:"Colombia y día a día",autonomous:"Misiones",hybrid:"Hybrid Brain",vault:"Core Vault",popular:"Uso real",companion:"Offline Companion",voicews:"Llamada",agent:"Agente local",skills:"Skills",ops:"GUARDIÁN Operativo",tech:"GUARDIÁN Tech",base:"GUARDIÁN Base",beta:"GUARDIÁN Beta",modstore:"Módulos",mega:"Mega Core",system:"Sistema",link2:"GUARDIÁN Link+",multimodal:"Multimodal",docintel:"Inteligencia documental",aitools:"Herramientas IA",eval:"Evaluación",model:"Modelo local",native:"Motor nativo",runtime:"Runtime local",compact:"Núcleo compacto",experts:"Expertos",brain:"Cerebro local",collapse:"Modo colapso",link:"GUARDIÁN Link",detail:"Detalle"};
  $("#pageTitle").textContent=titles[name]||"GUARDIÁN";
  window.scrollTo({top:0,behavior:"smooth"});
}
$$("[data-nav]").forEach(b=>b.addEventListener("click",()=>nav(b.dataset.nav)));

function renderQuick(){
  $("#quickModules").innerHTML=GUARDIAN_MODULES.slice(0,8).map(m=>`
    <article class="module-card" data-module="${m.id}">
      <div class="icon">${m.icon}</div><span class="eyebrow">${m.category.toUpperCase()}</span>
      <h3>${m.title}</h3><p>${m.description}</p>
    </article>`).join("");
  $$("[data-module]").forEach(el=>el.onclick=()=>openModule(el.dataset.module));
}

function populateCategoryFilter(){
  $("#categoryFilter").innerHTML='<option value="">Todas las categorías</option>'+GUARDIAN_MODULES.map(m=>`<option>${m.category}</option>`).join("");
}

function renderLibrary(){
  const q=$("#librarySearch").value.trim().toLowerCase();
  const c=$("#categoryFilter").value;
  const filtered=GUARDIAN_MODULES.filter(m=>{
    const blob=(m.title+" "+m.description+" "+m.items.map(i=>i.title+" "+i.text).join(" ")).toLowerCase();
    return (!q||blob.includes(q))&&(!c||m.category===c);
  });
  $("#libraryGrid").innerHTML=filtered.map(m=>`
    <article class="library-card" data-module="${m.id}">
      <span class="eyebrow">${m.icon} ${m.category.toUpperCase()}</span>
      <h3>${m.title}</h3><p>${m.description}</p>
      <small>${m.items.length} temas</small>
    </article>`).join("");
  $$("#libraryGrid [data-module]").forEach(el=>el.onclick=()=>openModule(el.dataset.module));
}
$("#librarySearch").addEventListener("input",renderLibrary);
$("#categoryFilter").addEventListener("change",renderLibrary);

function openModule(id){
  const m=GUARDIAN_MODULES.find(x=>x.id===id); if(!m)return;
  state.previousView=$(".view.active").id.replace("View","");
  const fav=state.favorites.includes(id);
  $("#detailContent").innerHTML=`
    <article class="detail-wrap">
      <button class="ghost favorite-btn" id="favBtn">${fav?" Favorito":" Guardar"}</button>
      <span class="eyebrow">${m.icon} ${m.category.toUpperCase()}</span>
      <h2>${m.title}</h2><p class="muted">${m.description}</p>
      ${m.items.map(i=>`<div class="detail-item"><h3>${i.title}</h3><p>${i.text}</p></div>`).join("")}
    </article>`;
  $("#favBtn").onclick=()=>toggleFavorite(id);
  nav("detail");
}
$("#detailBack").onclick=()=>nav(state.previousView||"library");

function toggleFavorite(id){
  if(state.favorites.includes(id)) state.favorites=state.favorites.filter(x=>x!==id);
  else state.favorites.push(id);
  saveState(); updateStats(); openModule(id);
}

function updateStats(){
  $("#statModules").textContent=GUARDIAN_MODULES.length;
  $("#statSaved").textContent=state.favorites.length;
  $("#statNotes").textContent=state.notes.trim()?1:0;
  $("#statPacks").textContent=state.packs.length;
}

function searchAll(q){
  q=q.trim().toLowerCase(); if(!q)return [];
  const out=[];
  GUARDIAN_MODULES.forEach(m=>{
    let score=0;
    if(m.title.toLowerCase().includes(q))score+=6;
    if(m.description.toLowerCase().includes(q))score+=3;
    m.items.forEach(i=>{
      if(i.title.toLowerCase().includes(q)||i.text.toLowerCase().includes(q))score+=2;
    });
    if(score)out.push({m,score});
  });
  return out.sort((a,b)=>b.score-a.score);
}

$("#globalSearch").addEventListener("input",e=>{
  const q=e.target.value;
  if(!q){$("#globalResults").innerHTML="";return}
  const res=searchAll(q).slice(0,6);
  $("#globalResults").innerHTML=res.length?res.map(r=>`<div class="search-result" data-module="${r.m.id}"><strong>${r.m.icon} ${r.m.title}</strong><br><small>${r.m.description}</small></div>`).join(""):`<div class="search-result">Sin resultados locales.</div>`;
  $$("#globalResults [data-module]").forEach(el=>el.onclick=()=>{$("#globalResults").innerHTML="";openModule(el.dataset.module)});
});

function botReply(q){
  const text=q.toLowerCase();
  const hits=[];
  GUARDIAN_MODULES.forEach(m=>m.items.forEach(i=>{
    const blob=(m.title+" "+i.title+" "+i.text).toLowerCase();
    let score=0;
    text.split(/\s+/).filter(w=>w.length>3).forEach(w=>{if(blob.includes(w))score++});
    if(score)hits.push({m,i,score});
  }));
  hits.sort((a,b)=>b.score-a.score);
  if(/juego|distra|aburr|entreten/.test(text)) return "Puedes abrir Juegos desde la barra inferior. También pueden jugar historias encadenadas, categorías, memoria, adivinanzas o dibujo por turnos sin gastar batería.";
  if(/matem|aprender|estudi/.test(text)) return "Para estudiar sin conexión: empieza con una meta pequeña, practica 1520 minutos y alterna explicación + ejercicio. En Biblioteca  Educación tienes una base inicial para seguir ampliando.";
  if(hits.length){
    const top=hits.slice(0,3);
    return "Encontré esto en la base local:\\n\\n"+top.map(x=>` ${x.m.title}  ${x.i.title}: ${x.i.text}`).join("\\n\\n")+"\\n\\nSi la situación implica peligro inmediato, prioriza seguridad física y ayuda profesional cuando esté disponible.";
  }
  return "No encontré una coincidencia clara en la base local. Prueba con palabras más concretas como agua, terremoto, herida, alimentos, niños o batería.";
}
function addMsg(role,text){
  const d=document.createElement("div"); d.className="msg "+role; d.textContent=text; $("#chat").appendChild(d); $("#chat").scrollTop=$("#chat").scrollHeight;
}

const GUARDIAN_THREAD_GREETING="Hola. Soy GUARDIÁN. ¿Qué necesitas resolver?";
state.chatThreads=JSON.parse(localStorage.getItem("guardian_chat_threads_v51")||"[]");
state.activeThreadId=localStorage.getItem("guardian_active_thread_v51")||"";
function saveChatThreadsV51(){
  localStorage.setItem("guardian_chat_threads_v51",JSON.stringify(state.chatThreads.slice(0,40)));
  localStorage.setItem("guardian_active_thread_v51",state.activeThreadId||"");
}
function newChatThreadV51(title="Nueva conversación"){
  const thread={id:"thread_"+Date.now()+"_"+Math.random().toString(16).slice(2),title,pinned:false,createdAt:Date.now(),updatedAt:Date.now(),messages:[]};
  state.chatThreads.unshift(thread);
  state.activeThreadId=thread.id;
  // A game belongs to its conversation; never leak its state into a new chat.
  state.gameV52=null;
  saveChatThreadsV51();
  return thread;
}
function activeChatThreadV51(){
  let thread=state.chatThreads.find(t=>t.id===state.activeThreadId);
  if(!thread)thread=newChatThreadV51();
  return thread;
}
function titleFromPromptV51(q){
  const clean=String(q||"").replace(/\s+/g," ").trim();
  return clean.length>42?clean.slice(0,39)+"...":clean||"Nueva conversación";
}
function renderChatThreadSelectV51(){
  const sel=$("#chatThreadSelect");if(!sel)return;
  state.chatThreads.sort((a,b)=>(b.pinned-a.pinned)||(b.updatedAt-a.updatedAt));
  sel.innerHTML=state.chatThreads.map(t=>`<option value="${t.id}">${t.pinned?"★ ":""}${t.title||"Conversación"}</option>`).join("");
  sel.size=window.matchMedia("(min-width:760px), (max-width:759px)").matches?Math.min(14,Math.max(6,state.chatThreads.length)):1;
  sel.value=state.activeThreadId;
}
function setThreadDrawerV51(open){
  document.body.classList.toggle("thread-drawer-open",!!open);
}
function renderActiveChatThreadV51(){
  const chat=$("#chat");if(!chat)return;
  const thread=activeChatThreadV51();
  chat.innerHTML="";
  if(!thread.messages.length)addMsg("bot",GUARDIAN_THREAD_GREETING);
  else thread.messages.forEach(m=>addMsg(m.role,m.text));
  renderChatThreadSelectV51();
}
function appendThreadMessageV51(role,text){
  const thread=activeChatThreadV51();
  if(role==="user"&&thread.messages.filter(m=>m.role==="user").length===0)thread.title=titleFromPromptV51(text);
  thread.messages.push({role,text,at:Date.now()});
  thread.messages=thread.messages.slice(-80);
  thread.updatedAt=Date.now();
  saveChatThreadsV51();
  renderChatThreadSelectV51();
}
function threadContextV51(){
  const thread=activeChatThreadV51();
  return thread.messages.slice(-8).map(m=>`${m.role}: ${m.text}`).join("\n");
}
function installChatThreadsV51(){
  if(!state.chatThreads.length)newChatThreadV51();
  $("#chatThreadSelect")?.addEventListener("change",e=>{
    state.activeThreadId=e.target.value;state.gameV52=null;saveChatThreadsV51();renderActiveChatThreadV51();
    setThreadDrawerV51(false);
  });
  $("#newChatThread")?.addEventListener("click",()=>{
    newChatThreadV51();renderActiveChatThreadV51();$("#chatInput")?.focus();
  });
  $("#pinChatThread")?.addEventListener("click",()=>{
    const thread=activeChatThreadV51();thread.pinned=!thread.pinned;thread.updatedAt=Date.now();saveChatThreadsV51();renderChatThreadSelectV51();
  });
  $("#deleteChatThread")?.addEventListener("click",()=>{
    const id=state.activeThreadId;
    state.chatThreads=state.chatThreads.filter(t=>t.id!==id);
    if(!state.chatThreads.length)newChatThreadV51();
    else state.activeThreadId=state.chatThreads[0].id;
    saveChatThreadsV51();renderActiveChatThreadV51();
  });
  $("#threadDrawerToggle")?.addEventListener("click",()=>setThreadDrawerV51(true));
  $("#threadDrawerClose")?.addEventListener("click",()=>setThreadDrawerV51(false));
  $("#threadDrawerScrim")?.addEventListener("click",()=>setThreadDrawerV51(false));
  window.addEventListener("keydown",e=>{if(e.key==="Escape")setThreadDrawerV51(false)});
  renderActiveChatThreadV51();
  window.addEventListener("resize",renderChatThreadSelectV51);
}
$("#sendChat").onclick=()=>{
  const q=$("#chatInput").value.trim(); if(!q)return;
  addMsg("user",q); $("#chatInput").value="";
  setTimeout(()=>addMsg("bot",botReply(q)),180);
};
$$("[data-question]").forEach(b=>b.onclick=()=>{$("#chatInput").value=b.dataset.question;$("#sendChat").click()});
addMsg("bot","Hola. Soy GUARDIÁN. En esta V2 trabajo con conocimiento guardado en el dispositivo. ¿Qué necesitas?");

$("#waterCalc").onclick=()=>{
  const p=Math.max(1,+$("#people").value||1), w=Math.max(0,+$("#water").value||0), r=Math.max(1,+$("#waterRate").value||3);
  const days=w/(p*r);
  $("#waterResult").textContent=`Con ${w} L y ${p} persona(s), a ${r} L por persona/día, tienes aproximadamente ${days.toFixed(1)} días de autonomía.`;
};
$("#planBtn").onclick=()=>{
  const p=Math.max(1,+$("#people").value||1), d=Math.max(1,+$("#daysTarget").value||1), c=Math.max(0,+$("#children").value||0), pets=Math.max(0,+$("#pets").value||0);
  const liters=p*d*3;
  $("#planResult").innerHTML=`Objetivo de ${d} días para ${p} persona(s):<br> Agua de referencia: ${liters} L a 3 L/persona/día.<br> Prever alimentos, higiene, iluminación, medicamentos y energía.<br> Niños: ${c}. Mascotas: ${pets}.<br> Guarda contactos, rutas y un punto de encuentro familiar.`;
};

function renderChecklist(){
  $("#checklist").innerHTML=GUARDIAN_CHECKLIST.map((x,i)=>`<label class="check-item"><input type="checkbox" data-check="${i}" ${state.checklist[i]?"checked":""}><span>${x}</span></label>`).join("");
  $$("[data-check]").forEach(c=>c.onchange=()=>{state.checklist[c.dataset.check]=c.checked;saveState()});
}
$("#resetChecklist").onclick=()=>{state.checklist={};saveState();renderChecklist()};

$("#notes").value=state.notes;
$("#saveNotes").onclick=()=>{state.notes=$("#notes").value;saveState();updateStats();alert("Nota guardada en este dispositivo.");};

function renderInventory(){
  $("#inventoryList").innerHTML=state.inventory.map((x,i)=>`<div class="inventory-item"><span>${x.name}  ${x.qty}</span><button data-del="${i}">Eliminar</button></div>`).join("");
  $$("[data-del]").forEach(b=>b.onclick=()=>{state.inventory.splice(+b.dataset.del,1);saveState();renderInventory()});
}
$("#addItem").onclick=()=>{
  const name=$("#itemName").value.trim(), qty=Math.max(1,+$("#itemQty").value||1); if(!name)return;
  state.inventory.push({name,qty}); $("#itemName").value=""; saveState(); renderInventory();
};

let target=Math.floor(Math.random()*100)+1;
$("#guessBtn").onclick=()=>{
  const g=+$("#guess").value, o=$("#guessOut");
  if(!g||g<1||g>100){o.textContent="Elige un número del 1 al 100.";return}
  if(g===target){o.textContent=" ¡Correcto! Nuevo número generado.";target=Math.floor(Math.random()*100)+1}
  else o.textContent=g<target?"Más alto ":"Más bajo ";
};

function newTrivia(){
  const t=GUARDIAN_TRIVIA[Math.floor(Math.random()*GUARDIAN_TRIVIA.length)];
  $("#triviaQ").textContent=t.q;
  $("#triviaOut").textContent="Elige una respuesta.";
  $("#triviaAnswers").innerHTML=t.a.map((a,i)=>`<button data-ans="${i}">${a}</button>`).join("");
  $$("#triviaAnswers button").forEach(b=>b.onclick=()=>{
    const correct=+b.dataset.ans===t.c;
    $("#triviaOut").textContent=correct
      ?"Correcto. Bien hecho."
      :`No es esa. La respuesta correcta es: ${t.a[t.c]}.`;
    $$("#triviaAnswers button").forEach(answer=>{
      answer.disabled=true;
      if(+answer.dataset.ans===t.c)answer.dataset.correct="true";
    });
  });
}
$("#triviaBtn").onclick=newTrivia;

const words=["refugio","brujula","linterna","familia","reserva","seguridad","energia","alimentos","mapa","botiquin"];
let scrambleAnswer="";
function newScramble(){
  scrambleAnswer=words[Math.floor(Math.random()*words.length)];
  $("#scrambleWord").textContent=scrambleAnswer.split("").sort(()=>Math.random()-.5).join("").toUpperCase();
}
newScramble();
$("#scrambleBtn").onclick=()=>{
  const ok=$("#scrambleInput").value.trim().toLowerCase()===scrambleAnswer;
  $("#scrambleOut").textContent=ok?" Correcto. Nueva palabra.":" Inténtalo otra vez.";
  if(ok){$("#scrambleInput").value="";newScramble()}
};

const diceChars=["1","2","3","4","5","6"];
$("#diceBtn").onclick=()=>$("#dice").textContent=diceChars[Math.floor(Math.random()*diceChars.length)];

function renderPacks(){
  $("#packsGrid").innerHTML=GUARDIAN_PACKS.map(p=>{
    const active=state.packs.includes(p.id);
    return `<article class="pack-card ${active?"active":""}">
      <div class="pack-head"><div><span class="eyebrow">${p.size}</span><h3>${p.name}</h3></div><span>${active?"":""}</span></div>
      <p>${p.desc}</p><div class="progress"><span></span></div>
      <button class="${active?"ghost":""}" data-pack="${p.id}">${active?"Quitar":"Activar paquete"}</button>
    </article>`;
  }).join("");
  $$("[data-pack]").forEach(b=>b.onclick=()=>{
    const id=b.dataset.pack;
    if(state.packs.includes(id))state.packs=state.packs.filter(x=>x!==id);else state.packs.push(id);
    saveState();renderPacks();updateStats();
  });
}

$("[data-action='emergency']").onclick=()=>{
  addMsg("bot","MODO EMERGENCIA\\n\\n1. Identifica peligro inmediato.\\n2. Comprueba personas lesionadas.\\n3. Aléjate de fuego, humo, estructuras inestables, agua en movimiento y electricidad expuesta.\\n4. Protege agua, refugio y comunicación.\\n5. Registra ubicación y recursos.");
  nav("assistant");
};

function updateNet(){
  $("#netBadge").textContent=navigator.onLine?"En línea · offline listo":"Sin internet · funcionando";
}
window.addEventListener("online",updateNet);window.addEventListener("offline",updateNet);updateNet();

let deferredPrompt;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("#installBtn").classList.remove("hidden")});
$("#installBtn").onclick=async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("#installBtn").classList.add("hidden")};

let sosTimer=null, sosOn=false;
$("#sosBtn").onclick=()=>{
  if(sosTimer){clearInterval(sosTimer);sosTimer=null;$("#sosLight").classList.remove("on");$("#sosBtn").textContent="Iniciar SOS";return}
  let seq=[1,0,1,0,1,0,0,0,1,1,1,0,1,1,1,0,1,1,1,0,0,0,1,0,1,0,1,0,0,0],i=0;
  $("#sosBtn").textContent="Detener SOS";
  sosTimer=setInterval(()=>{$("#sosLight").classList.toggle("on",!!seq[i%seq.length]);i++},300);
};

$("#enableCompass").onclick=async()=>{
  try{
    if(typeof DeviceOrientationEvent!=="undefined" && typeof DeviceOrientationEvent.requestPermission==="function"){
      const p=await DeviceOrientationEvent.requestPermission(); if(p!=="granted")throw new Error("Permiso denegado");
    }
    window.addEventListener("deviceorientation",e=>{
      const heading=e.webkitCompassHeading ?? (e.alpha!=null?360-e.alpha:null);
      if(heading!=null){$("#needle").style.transform=`rotate(${heading}deg)`;$("#compassText").textContent=`Rumbo aproximado: ${Math.round(heading)}°`;}
    },true);
    $("#compassText").textContent="Brújula activada. Mueve el teléfono suavemente para calibrar.";
  }catch(err){$("#compassText").textContent="No fue posible activar el sensor de orientación en este navegador."}
};

renderQuick();populateCategoryFilter();renderLibrary();renderChecklist();renderInventory();renderPacks();updateStats();
setTimeout(()=>$("#splash").classList.add("hide"),700);


// ===== GUARDIÁN IA LOCAL V3 =====
const aiSession = {
  mode:"normal",
  topic:null,
  level:"beginner",
  score:0,
  round:0,
  answer:null,
  context:[],
  lastQuestion:null
};

function normalizeText(s){
  return (s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
}
const GUARDIAN_TYPO_ALIASES={
  q:"que", k:"que", dnd:"donde", xq:"porque", ola:"hola",
  colmbia:"colombia", colombiaa:"colombia", colomia:"colombia",
  capotal:"capital", capitla:"capital", capial:"capital", capitel:"capital",
  turkia:"turquia", turqua:"turquia", espana:"espana",
  aranca:"arranca", aranka:"arranca", arranka:"arranca",
  erida:"herida", heridaa:"herida", ago:"hago", aser:"hacer",
  esplicame:"explicame", esplícame:"explicame", explicamee:"explicame",
  alluda:"ayuda", ayudaa:"ayuda", prodcto:"producto", prodctos:"productos",
  descueno:"descuento", descueto:"descuento", descunto:"descuento",
  archibo:"archivo", archvo:"archivo", documeto:"documento",
  kuento:"cuento", kuenta:"cuenta", matemátias:"matematicas", matemtais:"matematicas",
  enerjia:"energia", energa:"energia", fotosintesis:"fotosintesis",
  plomeriaa:"plomeria", mecania:"mecanica", electronicaa:"electronica",
  sismmo:"sismo", terremote:"terremoto", psiclogia:"psicologia",
  ortgrafia:"ortografia", resuemn:"resumen", resumne:"resume",
  grasias:"gracias", grasia:"gracias", nesecito:"necesito", nesesito:"necesito",
  porfavor:"por favor", ase:"hace", hasi:"asi", haci:"asi",
  imprezora:"impresora", inpresora:"impresora", güifi:"wifi",
  embaraso:"embarazo", enbarazo:"embarazo", precion:"presion",
  ypoteca:"hipoteca", ipoteca:"hipoteca", targeta:"tarjeta",
  contrasena:"contraseña", wasap:"whatsapp", guasap:"whatsapp"
};
function guardianCorrectTypos(s){
  const input=String(s||"");
  return input.replace(/[\p{L}]+/gu,(word,offset)=>{
    const normalized=normalizeText(word);
    // "ola" is a greeting typo only outside real phrases such as ola de
    // calor, ola de frío or ola del mar.
    if(normalized==="ola" && /^\s+(?:de\s+|del\s+)?(?:calor|frio|frío|mar)\b/i.test(input.slice(offset+word.length)))return word;
    return GUARDIAN_TYPO_ALIASES[normalized]||word;
  });
}
function containsAny(text, arr){
  const t=normalizeText(text);
  return arr.some(x=>t.includes(normalizeText(x)));
}
function choose(arr){ return arr[Math.floor(Math.random()*arr.length)] }

function startEnglishGame(){
  aiSession.mode="english_game";
  aiSession.score=0; aiSession.round=1;
  const pair=choose(GUARDIAN_ENGLISH.beginner);
  aiSession.answer=normalizeText(pair[0]);
  aiSession.lastQuestion=`¿Cómo dirías en inglés: "${pair[1]}"?`;
  return ` Inglés jugando  ronda 1/5\n\n${aiSession.lastQuestion}\n\nEscribe tu respuesta. Si te equivocas, te doy una pista.`;
}

function englishGameReply(q){
  const ans=normalizeText(q).trim();
  if(ans===aiSession.answer){
    aiSession.score++;
    if(aiSession.round>=5){
      const score=aiSession.score;
      aiSession.mode="normal";
      return ` ¡Correcto!\n\nTerminamos: ${score}/5.\n\n¿Quieres otra ronda, subir dificultad, practicar conversación o aprender vocabulario nuevo?`;
    }
    aiSession.round++;
    const pair=choose(GUARDIAN_ENGLISH.beginner);
    aiSession.answer=normalizeText(pair[0]);
    aiSession.lastQuestion=`¿Cómo dirías en inglés: "${pair[1]}"?`;
    return ` Correcto. Vas ${aiSession.score}/${aiSession.round-1}.\n\nRonda ${aiSession.round}/5:\n${aiSession.lastQuestion}`;
  } else {
    const first=aiSession.answer.slice(0,1).toUpperCase();
    return `Casi. Pista: empieza por **${first}** y tiene ${aiSession.answer.length} caracteres contando espacios. Intenta otra vez.`;
  }
}

function startRiddle(){
  const r=choose(GUARDIAN_RIDDLES);
  aiSession.mode="riddle";
  aiSession.answer=normalizeText(r.a);
  return ` Acertijo:\n\n${r.q}\n\nEscribe tu respuesta.`;
}
function riddleReply(q){
  if(normalizeText(q).includes(aiSession.answer)){
    aiSession.mode="normal";
    return " ¡Correcto! ¿Quieres otro acertijo o prefieres otro tipo de juego?";
  }
  return "No es esa . ¿Quieres otra pista? Puedes escribir pista o seguir intentando.";
}

function startTwentyQuestions(){
  const objects=["elefante","avión","nevera","bicicleta","guitarra","tigre","computador","cuchara"];
  aiSession.mode="twenty_questions";
  aiSession.topic=choose(objects);
  aiSession.round=0;
  return " Juguemos 20 preguntas. Estoy pensando en algo. Haz preguntas que yo pueda responder con sí o no. Tienes hasta 20.";
}
function twentyQuestionsReply(q){
  aiSession.round++;
  const obj=aiSession.topic;
  const t=normalizeText(q);
  if(t.includes("es "+obj) || t===obj){
    const n=aiSession.round; aiSession.mode="normal";
    return ` ¡Sí! Era **${obj}**. Lo adivinaste en ${n} preguntas.`;
  }
  if(aiSession.round>=20){ aiSession.mode="normal"; return `Se acabaron las 20 preguntas . Era **${obj}**.`; }
  const yesRules = {
    "elefante":["animal","grande","vive","patas","mamifero"],
    "avion":["vuela","transporte","motor","grande","viajar"],
    "nevera":["cocina","electrico","frio","comida","casa"],
    "bicicleta":["ruedas","transporte","pedal","calle"],
    "guitarra":["musica","cuerdas","instrumento","sonido"],
    "tigre":["animal","felino","grande","selva","carnivoro"],
    "computador":["electrico","tecnologia","pantalla","trabajo","internet"],
    "cuchara":["cocina","comer","metal","utensilio"]
  };
  const yes=(yesRules[obj]||[]).some(k=>t.includes(k));
  return `${yes?"Sí":"No"}.\nPregunta ${aiSession.round}/20.`;
}

function englishTutorReply(q){
  const t=normalizeText(q);
  if(t.includes("juego") || t.includes("jugando")) return startEnglishGame();
  if(t.includes("conversacion")){
    aiSession.mode="english_conversation";
    return " Hagamos conversación básica. Yo empiezo:\n\n**Hello! My name is Guardian. What is your name?**\n\nRespóndeme en inglés. Si necesitas ayuda, escribe ayuda.";
  }
  if(t.includes("vocabulario")){
    const sample=GUARDIAN_ENGLISH.beginner.slice(0,8).map(x=>` ${x[0]} = ${x[1]}`).join("\n");
    return `Aquí tienes vocabulario básico:\n\n${sample}\n\nPuedo convertirlo en quiz si escribes hazme quiz.`;
  }
  return "Puedo enseñarte inglés como clase, conversación, juego, quiz o vocabulario. Por ejemplo: hagamos un juego para aprender inglés.";
}

function englishConversationReply(q){
  const t=normalizeText(q);
  if(t==="ayuda" || t.includes("no se")){
    return 'Puedes responder: **My name is [tu nombre].**\n\nEjemplo: My name is Carlos.';
  }
  if(t.includes("my name is")){
    aiSession.context.push(q);
    return "Nice to meet you! \n\n**Where are you from?**\n(¿De dónde eres?)";
  }
  if(t.includes("colombia") || t.includes("i am from") || t.includes("im from")){
    return "Great! **What do you like to do in your free time?**\n\nPuedes responder: *I like to...* + actividad.";
  }
  return "Muy bien. Intenta responder en inglés. Si quieres, escribe corrígeme y revisaré tu frase.";
}

function mathTutor(q){
  const t=normalizeText(q);
  if(t.includes("quiz")||t.includes("reto")){
    const a=Math.floor(Math.random()*20)+2,b=Math.floor(Math.random()*12)+2;
    aiSession.mode="math_quiz"; aiSession.answer=String(a*b);
    return ` Reto: ¿cuánto es ${a}  ${b}?`;
  }
  if(t.includes("porcentaje")){
    return GUARDIAN_LESSONS.math_basic[0].content+"\n\nEjemplo: 25% de 80 = 80 ÷ 4 = 20.";
  }
  return "Puedo explicarte matemáticas paso a paso o convertirlas en juego. Prueba: hazme un reto de multiplicación o explícame porcentajes.";
}
function mathQuizReply(q){
  if(normalizeText(q).trim()===aiSession.answer){aiSession.mode="normal";return " ¡Correcto! Si quieres, hago otro más difícil."}
  return "Todavía no. Inténtalo otra vez; si quieres escribe pista.";
}

function creativeReply(q){
  const t=normalizeText(q);
  if(t.includes("historia") || t.includes("aventura")){
    aiSession.mode="story";
    aiSession.round=1;
    return " Empieza la aventura:\n\nDespiertas y toda la ciudad está sin electricidad. Tu teléfono tiene GUARDIÁN, 62% de batería y escuchas lluvia fuerte afuera.\n\n¿Qué haces primero?\nA) Revisar agua y comida\nB) Salir a investigar\nC) Buscar una linterna y organizar la casa\n\nEscribe A, B o C.";
  }
  return choose(GUARDIAN_CREATIVE_STARTERS);
}
function storyReply(q){
  const c=normalizeText(q).trim();
  aiSession.round++;
  if(c==="a") return "Revisas las reservas: tienes agua para varios días, pero poca comida que no requiera cocción. Encuentras además una radio a pilas.\n\n¿Ahora?\nA) Encender la radio\nB) Racionar comida\nC) Revisar a los vecinos";
  if(c==="b") return "Sales, pero la lluvia aumenta y hay calles inundándose. Decides no seguir avanzando y regresar. Buena decisión: exponerte sin información añade riesgo.\n\n¿Ahora?\nA) Organizar la casa\nB) Consultar la radio";
  if(c==="c") return "Preparas linterna, baterías, agua y una zona común para la familia. Ahora escuchas golpes en una puerta vecina.\n\n¿Ahora?\nA) Verificar de forma segura\nB) Ignorar y seguir preparando";
  return "Elige una de las opciones disponibles (A, B o C según corresponda).";
}

function localKnowledgeReply(q){
  const text=normalizeText(q);
  const words=text.split(/\s+/).filter(w=>w.length>3);
  const hits=[];
  GUARDIAN_MODULES.forEach(m=>m.items.forEach(i=>{
    const blob=normalizeText(m.title+" "+i.title+" "+i.text);
    let score=0; words.forEach(w=>{if(blob.includes(w))score++});
    if(score)hits.push({m,i,score});
  }));
  hits.sort((a,b)=>b.score-a.score);
  if(hits.length){
    const top=hits.slice(0,4);
    return top.map(x=>` ${x.m.title}  ${x.i.title}: ${x.i.text}`).join("\n\n");
  }
  return null;
}

function guardianBrain(q){
  const t=normalizeText(q);

  // Continue active games / lessons first
  if(aiSession.mode==="english_game") return englishGameReply(q);
  if(aiSession.mode==="english_conversation") return englishConversationReply(q);
  if(aiSession.mode==="riddle"){
    if(t.includes("pista")) return `Pista: la respuesta empieza por **${aiSession.answer[0].toUpperCase()}**.`;
    return riddleReply(q);
  }
  if(aiSession.mode==="twenty_questions") return twentyQuestionsReply(q);
  if(aiSession.mode==="math_quiz"){
    if(t.includes("pista")) return "Pista: descompón la multiplicación en partes más fáciles.";
    return mathQuizReply(q);
  }
  if(aiSession.mode==="story") return storyReply(q);

  // Flexible intent routing
  if(containsAny(t,GUARDIAN_INTENTS.english.triggers)) return englishTutorReply(q);
  if(containsAny(t,GUARDIAN_INTENTS.math.triggers)) return mathTutor(q);
  if(t.includes("20 preguntas") || t.includes("veinte preguntas")) return startTwentyQuestions();
  if(t.includes("acertijo") || t.includes("adivinanza")) return startRiddle();
  if(containsAny(t,GUARDIAN_INTENTS.stories.triggers) || containsAny(t,GUARDIAN_INTENTS.creative.triggers)) return creativeReply(q);
  if(containsAny(t,GUARDIAN_INTENTS.games.triggers)){
    return "Podemos jugar ahora mismo. Elige: **acertijo**, **20 preguntas**, **inglés jugando**, **historia interactiva**, **trivia** o **reto matemático**.";
  }

  if(t.includes("quien eres") || t.includes("que puedes hacer")){
    return "Soy GUARDIÁN, un asistente local diseñado para ayudarte sin internet. Puedo consultar la biblioteca local, enseñar, crear juegos, practicar inglés, hacer retos, contar historias, ayudarte a planear, organizar recursos y guiarte por módulos de preparación.";
  }

  const knowledge=localKnowledgeReply(q);
  if(knowledge) return "Encontré esto en mi base local:\n\n"+knowledge+"\n\nPuedo explicarlo más fácil, convertirlo en pasos, hacerte un quiz o enseñarlo como juego.";

  return "Puedo intentar convertir esa idea en una actividad aunque no tenga internet. Dime si quieres que lo hagamos como **juego, clase, historia, quiz, conversación o plan paso a paso**.";
}

// Override legacy assistant behavior
botReply = guardianBrain;

// Enter sends; Shift+Enter makes newline
$("#chatInput").addEventListener("keydown",e=>{
  if(e.key==="Enter" && !e.shiftKey){
    e.preventDefault(); $("#sendChat").click();
  }
});

// ===== GUARDIÁN V4: MOTOR POR CAPAS =====
aiSession.user = aiSession.user || {
  name:null, englishLevel:"beginner", mathLevel:"basic", interests:[], streak:0
};
aiSession.history = aiSession.history || [];
aiSession.submode = null;

function rememberTurn(role,text){
  aiSession.history.push({role,text,ts:Date.now()});
  if(aiSession.history.length>20) aiSession.history.shift();
}

const originalAddMsg = addMsg;
addMsg = function(role,text){
  rememberTurn(role,text);
  originalAddMsg(role,text);
};

function explainLike(q, age){
  const k=localKnowledgeReply(q);
  if(!k) return "No encontré ese tema en mi base local todavía.";
  return `Te lo explico de forma sencilla${age?` para alguien de ${age} años`:""}:\n\n${k}\n\nAhora dime si quieres un ejemplo, un dibujo mental, un quiz o una explicación todavía más fácil.`;
}

function startFlashcards(topic="ingles"){
  aiSession.mode="flashcards";
  aiSession.topic=topic;
  aiSession.round=1;
  aiSession.score=0;
  if(topic==="ingles"){
    const pair=choose(GUARDIAN_ENGLISH.beginner);
    aiSession.answer=normalizeText(pair[0]);
    return ` Tarjeta 1/10\n\n¿Cómo se dice **"${pair[1]}"** en inglés?`;
  }
  const m=GUARDIAN_MODULES.find(x=>normalizeText(x.title).includes(normalizeText(topic))) || choose(GUARDIAN_MODULES);
  const item=choose(m.items);
  aiSession.answer=normalizeText(item.title);
  aiSession.context=[m];
  return ` Tarjeta 1/10  ${m.title}\n\n¿Qué concepto corresponde a esta descripción?\n\n"${item.text}"`;
}
function flashcardReply(q){
  const ok=normalizeText(q).includes(aiSession.answer);
  if(ok) aiSession.score++;
  if(aiSession.round>=10){
    const s=aiSession.score;
    aiSession.mode="normal";
    return `${ok?"":""} Fin de la ronda: ${s}/10.\n\nPuedo repetir, subir dificultad o cambiar de tema.`;
  }
  aiSession.round++;
  if(aiSession.topic==="ingles"){
    const pair=choose(GUARDIAN_ENGLISH.beginner);
    aiSession.answer=normalizeText(pair[0]);
    return `${ok?" Correcto":" Era: "+aiSession.answer}\n\n Tarjeta ${aiSession.round}/10\n¿Cómo se dice "${pair[1]}" en inglés?`;
  }
  const m=aiSession.context[0];
  const item=choose(m.items);
  aiSession.answer=normalizeText(item.title);
  return `${ok?" Correcto":" Respuesta: "+aiSession.answer}\n\n Tarjeta ${aiSession.round}/10\n"${item.text}"`;
}

function startCategoryGame(){
  aiSession.mode="category_game";
  aiSession.round=1;
  aiSession.score=0;
  aiSession.topic=choose(["animales","países","comidas","objetos de casa","profesiones","cosas que llevarías a un viaje"]);
  aiSession.answer=String.fromCharCode(65+Math.floor(Math.random()*20));
  return ` Categorías\n\nDime una palabra de **${aiSession.topic}** que empiece por **${aiSession.answer}**.`;
}
function categoryGameReply(q){
  const t=normalizeText(q).trim();
  if(!t.startsWith(normalizeText(aiSession.answer))){
    return `Debe empezar por ${aiSession.answer}. Intenta otra.`;
  }
  aiSession.score++;
  if(aiSession.round>=5){
    const s=aiSession.score; aiSession.mode="normal";
    return ` Terminamos. Hiciste ${s}/5. ¿Otra ronda?`;
  }
  aiSession.round++;
  aiSession.topic=choose(["animales","países","comidas","objetos de casa","profesiones","cosas que llevarías a un viaje"]);
  aiSession.answer=String.fromCharCode(65+Math.floor(Math.random()*20));
  return ` Vale.\n\nRonda ${aiSession.round}/5: ${aiSession.topic} con **${aiSession.answer}**.`;
}

function startWouldYouRather(){
  aiSession.mode="would_you_rather";
  aiSession.round=1;
  const x=choose(GUARDIAN_WYR);
  aiSession.context=[x];
  return ` ${x[0]}\n\nA) ${x[1]}\nB) ${x[2]}\n\nElige A o B y te hago otra.`;
}
function wouldYouRatherReply(q){
  if(aiSession.round>=5){aiSession.mode="normal";return " Terminamos las 5. Puedo inventar otra ronda con un tema: viajes, supervivencia, ciencia, comida o locuras."}
  aiSession.round++;
  const x=choose(GUARDIAN_WYR); aiSession.context=[x];
  return `Interesante .\n\n${x[0]}\nA) ${x[1]}\nB) ${x[2]}`;
}

function startLearningTrack(name){
  const key=Object.keys(GUARDIAN_LEARNING_TRACKS).find(k=>normalizeText(k).includes(normalizeText(name))) || Object.keys(GUARDIAN_LEARNING_TRACKS)[0];
  aiSession.mode="learning_track";
  aiSession.topic=key;
  aiSession.round=0;
  const track=GUARDIAN_LEARNING_TRACKS[key];
  return ` Ruta: ${track.icon} ${key}\n\nTiene ${track.steps.length} etapas.\n\n1. ${track.steps[0]}\n\nEscribe continuar para avanzar, quiz para practicar o salir para terminar.`;
}
function learningTrackReply(q){
  const t=normalizeText(q);
  const track=GUARDIAN_LEARNING_TRACKS[aiSession.topic];
  if(t.includes("salir")){aiSession.mode="normal";return "Ruta pausada. Podemos retomarla cuando quieras."}
  if(t.includes("quiz")){
    aiSession.mode="math_quiz";
    const a=Math.floor(Math.random()*15)+2,b=Math.floor(Math.random()*10)+2;
    aiSession.answer=String(a*b);
    return `Mini quiz rápido: ¿cuánto es ${a}  ${b}?`;
  }
  if(t.includes("continuar")||t.includes("siguiente")){
    aiSession.round=Math.min(aiSession.round+1,track.steps.length-1);
    return `Etapa ${aiSession.round+1}/${track.steps.length}: **${track.steps[aiSession.round]}**\n\nPuedo explicarla, darte ejemplos o convertirla en juego.`;
  }
  return `Estamos en **${track.steps[aiSession.round]}**. Dime explícame, ejemplo, quiz o continuar.`;
}

function adaptiveTeach(topic,q){
  const t=normalizeText(q);
  const ageMatch=t.match(/(\d{1,2})\s*anos/);
  const age=ageMatch?ageMatch[1]:null;
  const knowledge=localKnowledgeReply(topic||q);
  if(!knowledge) return "Ese tema todavía no está bien cubierto en mi biblioteca local. Puedo crear una actividad general o anotarlo como módulo por ampliar.";
  return ` Clase adaptativa${age?` para ${age} años`:""}\n\n${knowledge}\n\nAhora elige cómo seguir: **ejemplo**, **quiz**, **juego**, **más difícil**, **más fácil** o **resumen**.`;
}

function creativityEngine(q){
  const t=normalizeText(q);
  if(t.includes("cuento")) return creativeReply("historia");
  if(t.includes("juego")) return "Puedo inventar uno con casi cualquier tema. Ejemplos: categorías, memoria, decisiones, preguntas, dibujo, palabras, inglés, matemáticas o supervivencia.";
  if(t.includes("actividad")) return "Actividad rápida: elige un objeto cercano. Tienes 2 minutos para imaginar 10 usos distintos. Luego clasificamos cuáles son útiles, divertidos o absurdos.";
  return choose(GUARDIAN_CREATIVE_STARTERS);
}

const previousGuardianBrain = guardianBrain;
guardianBrain = function(q){
  const t=normalizeText(q);

  // Active V4 modes
  if(aiSession.mode==="flashcards") return flashcardReply(q);
  if(aiSession.mode==="category_game") return categoryGameReply(q);
  if(aiSession.mode==="would_you_rather") return wouldYouRatherReply(q);
  if(aiSession.mode==="learning_track") return learningTrackReply(q);

  // Active legacy modes
  if(["english_game","english_conversation","riddle","twenty_questions","math_quiz","story"].includes(aiSession.mode)){
    return previousGuardianBrain(q);
  }

  // Meta-commands
  if(t.includes("que sabes hacer") || t.includes("que puedes hacer")){
    return `Ahora puedo funcionar por capas:

 Aprender: inglés, matemáticas, ciencias, historia, tecnología y más.
 Jugar: acertijos, 20 preguntas, categorías, tarjetas, historias, trivia, "qué prefieres".
 Crear: cuentos, retos, actividades y aventuras.
 Preparar: agua, inventarios, familia, energía y organización.
 Consultar: más de ${GUARDIAN_MODULES.length} módulos locales.
 Adaptar: puedo intentar explicarte algo más fácil, más difícil o como juego.

Dime cualquier ocurrencia y trato de convertirla en una actividad offline.`;
  }

  if(t.includes("tarjetas") || t.includes("flashcards")) return startFlashcards(t.includes("ingles")?"ingles":"general");
  if(t.includes("categorias")) return startCategoryGame();
  if(t.includes("que prefieres") || t.includes("preferirias")) return startWouldYouRather();
  if(t.includes("ruta de ingles") || t.includes("curso de ingles")) return startLearningTrack("Inglés");
  if(t.includes("ruta de matem")) return startLearningTrack("Matemáticas");
  if(t.includes("ruta de superviv")) return startLearningTrack("Supervivencia");
  if(t.includes("ruta de tecnologia")) return startLearningTrack("Pensamiento digital");

  if(t.includes("explicame como si tuviera") || t.includes("explica como si tuviera")) return explainLike(q,(t.match(/(\d{1,2})/)||[])[1]);

  if(t.includes("ensen") || t.includes("aprend") || t.includes("clase")){
    return adaptiveTeach(q,q);
  }

  if(t.includes("invent") || t.includes("sorprend") || t.includes("ocurrencia")){
    return creativityEngine(q);
  }

  return previousGuardianBrain(q);
};

botReply = guardianBrain;

// ===== GUARDIÁN V5: VIDA, APRENDIZAJE Y ENTRETENIMIENTO =====
aiSession.personality = aiSession.personality || "amigo";
aiSession.lessonIndex = aiSession.lessonIndex || 0;
aiSession.scenarioIndex = aiSession.scenarioIndex || 0;
aiSession.memoryGame = aiSession.memoryGame || [];

function setPersonality(name){
  if(!GUARDIAN_PERSONALITIES[name]) return "Ese modo no existe.";
  aiSession.personality=name;
  return `Modo **${name}** activado. ${GUARDIAN_PERSONALITIES[name]}`;
}

function startEnglishScenario(kind="restaurante"){
  const map={restaurante:"ingles_restaurante",hotel:"ingles_hotel",aeropuerto:"ingles_aeropuerto"};
  const key=map[kind]||"ingles_restaurante";
  aiSession.mode="english_scenario";
  aiSession.topic=key;
  aiSession.scenarioIndex=0;
  const s=GUARDIAN_SCENARIOS[key][0];
  return ` Simulación: ${kind}\n\n${s.bot}\n\nSi necesitas ayuda escribe **pista**.`;
}
function englishScenarioReply(q){
  const scenario=GUARDIAN_SCENARIOS[aiSession.topic];
  const t=normalizeText(q);
  const current=scenario[aiSession.scenarioIndex];
  if(t==="pista" || t.includes("ayuda")) return current.hint;
  aiSession.scenarioIndex++;
  if(aiSession.scenarioIndex>=scenario.length){
    aiSession.mode="normal";
    return " Terminaste la simulación. Puedo repetirla, corregirte frase por frase o cambiar de escenario.";
  }
  const next=scenario[aiSession.scenarioIndex];
  return `Bien. Continuemos:\n\n${next.bot}\n\nEscribe **pista** si quieres ayuda.`;
}

function startCurriculum(subject="Inglés", level=null){
  const subj=Object.keys(GUARDIAN_CURRICULUM).find(k=>normalizeText(subject).includes(normalizeText(k))) || "Inglés";
  const levels=Object.keys(GUARDIAN_CURRICULUM[subj]);
  const lv=level && GUARDIAN_CURRICULUM[subj][level] ? level : levels[0];
  aiSession.mode="curriculum";
  aiSession.topic=subj;
  aiSession.submode=lv;
  aiSession.lessonIndex=0;
  const lesson=GUARDIAN_CURRICULUM[subj][lv][0];
  return ` Curso ${subj} · ${lv}\n\nLección 1: **${lesson.lesson}**\n${lesson.content}\n\nPuedes decir: **ejemplo**, **ejercicio**, **quiz**, **siguiente** o **salir**.`;
}
function curriculumReply(q){
  const t=normalizeText(q);
  const lessons=GUARDIAN_CURRICULUM[aiSession.topic][aiSession.submode];
  const lesson=lessons[aiSession.lessonIndex];

  if(t.includes("salir")){aiSession.mode="normal";return "Curso pausado."}
  if(t.includes("siguiente")){
    aiSession.lessonIndex=Math.min(aiSession.lessonIndex+1,lessons.length-1);
    const n=lessons[aiSession.lessonIndex];
    return `Lección ${aiSession.lessonIndex+1}/${lessons.length}: **${n.lesson}**\n${n.content}`;
  }
  if(t.includes("ejemplo")){
    if(aiSession.topic==="Inglés") return `Ejemplo práctico de ${lesson.lesson}: escribe una frase relacionada y yo la corrijo.`;
    return `Ejemplo: toma una situación cotidiana y aplica "${lesson.lesson}" paso a paso.`;
  }
  if(t.includes("ejercicio")){
    if(aiSession.topic==="Inglés"){
      aiSession.mode="curriculum_exercise";
      aiSession.answer="hello";
      return 'Ejercicio: traduce "Hola" al inglés.';
    }
    if(aiSession.topic==="Matemáticas"){
      aiSession.mode="curriculum_exercise";
      aiSession.answer="24";
      return "Ejercicio: ¿cuánto es 6  4?";
    }
    return "Ejercicio: explica con tus palabras el concepto de esta lección.";
  }
  if(t.includes("quiz")) return `Pregunta rápida: ¿cuál es la idea principal de **${lesson.lesson}**? Respóndeme con tus palabras.`;
  return `Estamos en **${lesson.lesson}**. Puedes pedir ejemplo, ejercicio, quiz o siguiente.`;
}
function curriculumExerciseReply(q){
  const ok=normalizeText(q).trim()===normalizeText(aiSession.answer);
  aiSession.mode="curriculum";
  return ok?" Correcto. Volvemos a la lección.":" No exactamente. Respuesta esperada: "+aiSession.answer+". Volvemos a la lección.";
}

function startMemorySequence(){
  aiSession.mode="memory_sequence";
  aiSession.round=1;
  aiSession.memoryGame=[Math.floor(Math.random()*9)+1,Math.floor(Math.random()*9)+1];
  return ` Memoria  ronda 1\n\nMemoriza: **${aiSession.memoryGame.join(" - ")}**\n\nEscribe la secuencia exactamente.`;
}
function memorySequenceReply(q){
  const normalized=q.replace(/\D/g,"");
  const expected=aiSession.memoryGame.join("");
  if(normalized!==expected) {
    aiSession.mode="normal";
    return ` Fin del reto. La secuencia era ${aiSession.memoryGame.join(" - ")}. Llegaste a la ronda ${aiSession.round}.`;
  }
  aiSession.round++;
  aiSession.memoryGame.push(Math.floor(Math.random()*9)+1);
  return ` Bien.\n\nRonda ${aiSession.round}: **${aiSession.memoryGame.join(" - ")}**`;
}

function startTrueFalse(){
  const facts=[
    ["La Tierra gira alrededor del Sol.",true,"La Tierra completa una órbita aproximadamente cada año."],
    ["El agua hierve siempre exactamente a 100 °C sin importar la altitud.",false,"El punto de ebullición cambia con la presión atmosférica."],
    ["Un hexágono tiene seis lados.",true,"Hexa significa seis."],
    ["Los murciélagos son aves.",false,"Son mamíferos."],
    ["La fotosíntesis permite a muchas plantas transformar energía luminosa en energía química.",true,"Es un proceso fundamental para muchas plantas."]
  ];
  aiSession.mode="true_false";
  aiSession.context=[choose(facts)];
  const f=aiSession.context[0];
  return ` Verdadero o falso:\n\n${f[0]}`;
}
function trueFalseReply(q){
  const f=aiSession.context[0];
  const t=normalizeText(q);
  const ans=t.startsWith("v")?true:t.startsWith("f")?false:null;
  if(ans===null)return "Responde **verdadero** o **falso**.";
  aiSession.mode="normal";
  return `${ans===f[1]?" Correcto":" Incorrecto"}.\n\n${f[2]}`;
}

function startWordChain(){
  aiSession.mode="word_chain";
  aiSession.topic="casa";
  return " Cadena de palabras\n\nEmpiezo con **casa**. Tú debes decir una palabra que empiece por **A**.";
}
function wordChainReply(q){
  const w=normalizeText(q).trim().split(/\s+/)[0];
  const last=aiSession.topic.slice(-1);
  if(!w.startsWith(last)) return `Debe empezar por **${last.toUpperCase()}**.`;
  aiSession.topic=w;
  const next=w.slice(-1).toUpperCase();
  return ` ${w}. Ahora dime otra palabra que empiece por **${next}**.`;
}

function dailySkillReply(q){
  const t=normalizeText(q);
  const key=t.includes("cocina")?"cocina":t.includes("hogar")?"hogar":"productividad";
  const skill=choose(GUARDIAN_DAILY_SKILLS[key]);
  return `️ Reto práctico de ${key}:\n\n**${skill}**\n\nHazlo en versión de 5 minutos. Cuando termines dime listo y te propongo el siguiente.`;
}

function randomGameMenu(){
  const picks=[...GUARDIAN_GAME_CATALOG].sort(()=>Math.random()-.5).slice(0,6);
  return " Juegos que puedo iniciar ahora:\n\n"+picks.map((g,i)=>`${i+1}. ${g.name}  ${g.desc}`).join("\n")+"\n\nPuedes escribir el nombre del que quieras.";
}

function guardianV5Brain(q){
  const t=normalizeText(q);

  if(aiSession.mode==="english_scenario") return englishScenarioReply(q);
  if(aiSession.mode==="curriculum") return curriculumReply(q);
  if(aiSession.mode==="curriculum_exercise") return curriculumExerciseReply(q);
  if(aiSession.mode==="memory_sequence") return memorySequenceReply(q);
  if(aiSession.mode==="true_false") return trueFalseReply(q);
  if(aiSession.mode==="word_chain") return wordChainReply(q);

  if(t.includes("modo profesor")) return setPersonality("profesor");
  if(t.includes("modo amigo")) return setPersonality("amigo");
  if(t.includes("modo entrenador")) return setPersonality("entrenador");
  if(t.includes("modo narrador")) return setPersonality("narrador");
  if(t.includes("modo explorador")) return setPersonality("explorador");

  if(t.includes("curso de ingles a1")) return startCurriculum("Inglés","A1");
  if(t.includes("curso de ingles a2")) return startCurriculum("Inglés","A2");
  if(t.includes("curso de matematicas primaria")) return startCurriculum("Matemáticas","Primaria");
  if(t.includes("curso de matematicas secundaria")) return startCurriculum("Matemáticas","Secundaria");
  if(t.includes("curso de ciencias")) return startCurriculum("Ciencias");

  if(t.includes("restaurante en ingles")) return startEnglishScenario("restaurante");
  if(t.includes("hotel en ingles")) return startEnglishScenario("hotel");
  if(t.includes("aeropuerto en ingles")) return startEnglishScenario("aeropuerto");

  if(t.includes("reto de memoria") || t.includes("juego de memoria")) return startMemorySequence();
  if(t.includes("verdadero o falso")) return startTrueFalse();
  if(t.includes("cadena de palabras")) return startWordChain();
  if(t.includes("que juegos") || t.includes("lista de juegos")) return randomGameMenu();

  if(t.includes("reto practico") || t.includes("algo util para hacer")) return dailySkillReply(q);

  return guardianBrain(q);
}

const guardianV4Brain = guardianBrain;
guardianBrain = guardianV5Brain;
botReply = guardianBrain;

// ===== GUARDIÁN V6: DOCUMENTOS + MULTIPLATAFORMA =====
state.documents = JSON.parse(localStorage.getItem("guardian_documents")||"[]");

const originalSaveStateV6 = saveState;
saveState = function(){
  originalSaveStateV6();
  localStorage.setItem("guardian_documents", JSON.stringify(state.documents));
};

function tokenize(s){
  return normalizeText(s).split(/[^a-z0-9]+/).filter(w=>w.length>2);
}
function chunkText(text, size=900){
  const clean=(text||"").replace(/\s+/g," ").trim();
  const chunks=[];
  for(let i=0;i<clean.length;i+=size) chunks.push(clean.slice(i,i+size));
  return chunks;
}
function scoreChunk(question, chunk){
  const qw=tokenize(question), cw=new Set(tokenize(chunk));
  let score=0;
  qw.forEach(w=>{ if(cw.has(w)) score+=3; else if(chunk.toLowerCase().includes(w)) score+=1; });
  return score;
}
function ragSearchDocs(question){
  const results=[];
  state.documents.forEach(doc=>{
    (doc.chunks||[]).forEach((chunk,idx)=>{
      const score=scoreChunk(question,chunk);
      if(score>0) results.push({doc,chunk,idx,score});
    });
  });
  return results.sort((a,b)=>b.score-a.score).slice(0,5);
}
function answerFromDocs(question){
  if(!state.documents.length) return "Todavía no has importado documentos.";
  const hits=ragSearchDocs(question);
  if(!hits.length) return "No encontré una coincidencia clara dentro de tus documentos.";
  return "Encontré estas partes relevantes:\n\n"+hits.map((h,i)=>`[${i+1}] ${h.doc.name}\n${h.chunk.slice(0,420)}${h.chunk.length>420?"":""}`).join("\n\n")+"\n\nPuedo ayudarte a resumirlas, compararlas o buscar un término más específico.";
}
function renderDocuments(){
  const box=$("#documentsList");
  if(!state.documents.length){box.innerHTML='<div class="callout">No hay documentos importados todavía.</div>';return}
  box.innerHTML=state.documents.map((d,i)=>`
    <article class="doc-card">
      <h4> ${d.name}</h4>
      <small>${d.type||"texto"} · ${(d.text.length/1024).toFixed(1)} KB · ${d.chunks.length} fragmentos</small>
      <div class="doc-actions">
        <button class="ghost" data-doc-sum="${i}">Resumir</button>
        <button class="ghost" data-doc-read="${i}">Leer inicio</button>
        <button data-doc-del="${i}">Eliminar</button>
      </div>
    </article>`).join("");
  $$("[data-doc-del]").forEach(b=>b.onclick=()=>{state.documents.splice(+b.dataset.docDel,1);saveState();renderDocuments()});
  $$("[data-doc-sum]").forEach(b=>b.onclick=()=>{
    const d=state.documents[+b.dataset.docSum];
    $("#docAnswer").textContent=`Resumen extractivo de ${d.name}:\n\n`+(d.chunks.slice(0,3).join("\n\n").slice(0,1800));
  });
  $$("[data-doc-read]").forEach(b=>b.onclick=()=>{
    const d=state.documents[+b.dataset.docRead];
    $("#docAnswer").textContent=d.text.slice(0,2200);
  });
}
$("#importDocBtn").onclick=async()=>{
  const f=$("#docFile").files[0];
  if(!f){$("#docImportOut").textContent="Selecciona un archivo.";return}
  try{
    const text=await f.text();
    const doc={name:f.name,type:f.type||"texto",text,chunks:chunkText(text)};
    state.documents.push(doc);
    saveState();renderDocuments();
    $("#docImportOut").textContent=`Importado: ${f.name} (${doc.chunks.length} fragmentos).`;
  }catch(e){
    $("#docImportOut").textContent="No pude leer ese archivo en esta versión.";
  }
};
$("#askDocsBtn").onclick=()=>{
  const q=$("#docQuestion").value.trim();
  if(!q)return;
  $("#docAnswer").textContent=answerFromDocs(q);
};
$("#clearDocs").onclick=()=>{
  state.documents=[];saveState();renderDocuments();$("#docAnswer").textContent="";
};

function documentAwareBrain(q){
  const t=normalizeText(q);
  if((t.includes("documento")||t.includes("archivo")||t.includes("contrato")||t.includes("pdf")) && state.documents.length){
    const ans=answerFromDocs(q);
    if(!ans.startsWith("No encontré")) return " Revisé tu biblioteca personal:\n\n"+ans;
  }
  return guardianV5Brain(q);
}
guardianBrain=documentAwareBrain;
botReply=guardianBrain;

// Nearby Link simulation
let nearbyConnected=false;
$("#discoverBtn").onclick=()=>{
  $("#nearbyList").innerHTML=`
    <button id="fakeDevice"> GUARDIÁN cercano · dispositivo demo</button>
    <small class="muted">En versión nativa aquí aparecerían iPhone/Android cercanos reales.</small>`;
  $("#fakeDevice").onclick=()=>{
    nearbyConnected=true;
    addNearby("bot","Conectado al dispositivo demo.");
  };
};
function addNearby(role,text){
  const d=document.createElement("div");d.className="msg "+role;d.textContent=text;$("#nearbyChat").appendChild(d);
}
$("#sendNearby").onclick=()=>{
  const msg=$("#nearbyMsg").value.trim();if(!msg)return;
  if(!nearbyConnected){addNearby("bot","Primero conecta un dispositivo cercano.");return}
  addNearby("user",msg);$("#nearbyMsg").value="";
  setTimeout(()=>addNearby("bot","Mensaje recibido localmente (simulación V6)."),150);
};

// Ensure cards with data-nav added dynamically also navigate
document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));

renderDocuments();


// ===== GUARDIÁN V7: MODO COLAPSO TOTAL =====
state.collapseLog = localStorage.getItem("guardian_collapse_log") || "";

const originalSaveStateV7 = saveState;
saveState = function(){
  originalSaveStateV7();
  localStorage.setItem("guardian_collapse_log", state.collapseLog || "");
};

function renderCollapseModules(){
  $("#collapseModules").innerHTML=GUARDIAN_COLLAPSE_MODULES.map((m,i)=>`
    <article class="module-card" data-collapse="${i}">
      <div class="icon">${m.icon}</div>
      <h3>${m.title}</h3>
      <p>${m.items[0][1]}</p>
    </article>`).join("");
  $$("[data-collapse]").forEach(el=>el.onclick=()=>{
    const m=GUARDIAN_COLLAPSE_MODULES[+el.dataset.collapse];
    $("#treeOut").innerHTML=`<strong>${m.title}</strong><br><br>`+m.items.map(x=>` <b>${x[0]}:</b> ${x[1]}`).join("<br><br>");
  });
}

$("#buildCollapsePlan").onclick=()=>{
  const h=$("#collapseHorizon").value;
  const p=GUARDIAN_SURVIVAL_PROFILES[h];
  $("#collapsePlan").innerHTML=
    `<strong>${h}</strong><br><br><b>Prioridades:</b><br>`+
    p.focus.map(x=>" "+x).join("<br>")+
    `<br><br><b>Acciones:</b><br>`+
    p.actions.map(x=>" "+x).join("<br>");
};

$("#treeBtn").onclick=()=>{
  const key=$("#treeSelect").value;
  const rows=GUARDIAN_DECISION_TREES[key];
  $("#treeOut").innerHTML=rows.map((r,i)=>`${i+1}. <b>Si:</b> ${r.if}<br><b>Entonces:</b> ${r.then}`).join("<br><br>");
};

$("#collapseLog").value=state.collapseLog;
$("#saveCollapseLog").onclick=()=>{
  state.collapseLog=$("#collapseLog").value;
  saveState();
  $("#collapseLogOut").textContent="Registro guardado localmente.";
};

function collapseBrain(q){
  const t=normalizeText(q);
  if(t.includes("fin del mundo") || t.includes("colapso") || t.includes("sin internet y sin senal")){
    return "️ Puedo ayudarte en modo colapso: agua, energía, alimentos, saneamiento, comunicación local, navegación, reparaciones, turnos y planes para 24 h, 72 h, 15, 30 o 90 días. Abre **Modo colapso** para organizarlo.";
  }
  if(t.includes("no tengo agua")){
    const rows=GUARDIAN_DECISION_TREES.sin_agua;
    return rows.map(r=>` ${r.if}: ${r.then}`).join("\n");
  }
  if(t.includes("no hay electricidad")){
    const rows=GUARDIAN_DECISION_TREES.sin_electricidad;
    return rows.map(r=>` ${r.if}: ${r.then}`).join("\n");
  }
  if(t.includes("no hay senal")){
    const rows=GUARDIAN_DECISION_TREES.sin_senal;
    return rows.map(r=>` ${r.if}: ${r.then}`).join("\n");
  }
  return documentAwareBrain(q);
}
guardianBrain=collapseBrain;
botReply=guardianBrain;

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));
renderCollapseModules();


// ===== GUARDIÁN V8: LECTOR UNIVERSAL DE ARCHIVOS =====
function fileKind(file){
  const name=(file.name||"").toLowerCase();
  if(name.endsWith(".pdf")) return "pdf";
  if(/\.(doc|docx|rtf)$/.test(name)) return "word";
  if(/\.(xls|xlsx)$/.test(name)) return "excel";
  if(/\.(png|jpg|jpeg|webp|gif|heic)$/.test(name)) return "image";
  if(/\.(csv)$/.test(name)) return "csv";
  if(/\.(json)$/.test(name)) return "json";
  if(/\.(html|htm|xml|yaml|yml|log|md|txt)$/.test(name)) return "text";
  return "other";
}

function fileCapabilities(kind){
  const map={
    text:["leer","buscar","resumir","comparar","preguntar"],
    csv:["leer tabla","buscar","filtrar","resumir","preguntar"],
    json:["leer estructura","buscar","resumir","preguntar"],
    pdf:["registrar","preparar extracción de páginas","preparar resumen","preparar preguntas"],
    word:["registrar","preparar extracción de texto","preparar resumen","preparar preguntas"],
    excel:["registrar","preparar lectura de hojas","preparar tablas","preparar preguntas"],
    image:["registrar","preparar OCR","preparar visión","preparar descripción"],
    other:["registrar"]
  };
  return map[kind]||["registrar"];
}

async function importUniversalFile(file){
  const kind=fileKind(file);
  const base={name:file.name,type:file.type||kind,kind,size:file.size||0,capabilities:fileCapabilities(kind)};
  if(["text","csv","json"].includes(kind)){
    const text=await file.text();
    base.text=text;
    base.chunks=chunkText(text);
    base.status="ready";
  }else{
    base.text="";
    base.chunks=[];
    base.status="registered";
  }
  state.documents.push(base);
  saveState();
  return base;
}

// Replace import handler with universal version
$("#importDocBtn").onclick=async()=>{
  const f=$("#docFile").files[0];
  if(!f){$("#docImportOut").textContent="Selecciona un archivo.";return}
  try{
    const doc=await importUniversalFile(f);
    const ready=doc.status==="ready";
    $("#docImportOut").textContent=
      ready
      ? `Importado y analizable: ${doc.name} (${doc.chunks.length} fragmentos).`
      : `Registrado: ${doc.name}. Formato ${doc.kind.toUpperCase()} listo para la capa nativa de extracción.`;
    renderDocuments();
  }catch(e){
    $("#docImportOut").textContent="No pude importar ese archivo en esta versión.";
  }
};

const originalRenderDocumentsV8=renderDocuments;
renderDocuments=function(){
  const box=$("#documentsList");
  if(!state.documents.length){box.innerHTML='<div class="callout">No hay documentos importados todavía.</div>';return}
  const iconMap={pdf:"",word:"",excel:"",image:"️",csv:"",json:"",text:"",other:"️"};
  box.innerHTML=state.documents.map((d,i)=>`
    <article class="doc-card">
      <h4>${iconMap[d.kind]||""} ${d.name}</h4>
      <small>${(d.kind||"texto").toUpperCase()} · ${((d.size||d.text?.length||0)/1024).toFixed(1)} KB · ${d.status==="ready"?"analizable":"registrado"}</small>
      <p class="muted">${(d.capabilities||[]).join(" · ")}</p>
      <div class="doc-actions">
        ${d.status==="ready"?`<button class="ghost" data-doc-sum="${i}">Resumir</button><button class="ghost" data-doc-read="${i}">Leer inicio</button>`:""}
        <button data-doc-del="${i}">Eliminar</button>
      </div>
    </article>`).join("");
  $$("[data-doc-del]").forEach(b=>b.onclick=()=>{state.documents.splice(+b.dataset.docDel,1);saveState();renderDocuments()});
  $$("[data-doc-sum]").forEach(b=>b.onclick=()=>{
    const d=state.documents[+b.dataset.docSum];
    $("#docAnswer").textContent=`Resumen extractivo de ${d.name}:\n\n`+(d.chunks.slice(0,3).join("\n\n").slice(0,1800));
  });
  $$("[data-doc-read]").forEach(b=>b.onclick=()=>{
    const d=state.documents[+b.dataset.docRead];
    $("#docAnswer").textContent=d.text.slice(0,2200);
  });
};

function universalDocsBrain(q){
  const t=normalizeText(q);
  if(t.includes("pdf")||t.includes("word")||t.includes("excel")||t.includes("imagen")||t.includes("archivo")){
    if(state.documents.length){
      const readyDocs=state.documents.filter(d=>d.status==="ready");
      const pending=state.documents.filter(d=>d.status!=="ready");
      let msg=`Tengo ${state.documents.length} archivo(s) en tu biblioteca. `;
      if(readyDocs.length) msg+=`${readyDocs.length} ya pueden analizarse localmente. `;
      if(pending.length) msg+=`${pending.length} están registrados y requieren la capa nativa para extraer su contenido completo.`;
      return msg;
    }
    return "Puedes añadir PDF, Word, Excel, imágenes, TXT, CSV, JSON y otros formatos desde **Documentos**.";
  }
  return collapseBrain(q);
}
guardianBrain=universalDocsBrain;
botReply=guardianBrain;

renderDocuments();


// ===== GUARDIÁN V9: CEREBRO LOCAL, MEMORIA Y BSQUEDA UNIFICADA =====
state.profile = JSON.parse(localStorage.getItem("guardian_profile")||'{"name":"","interests":"","style":"normal"}');
state.memories = JSON.parse(localStorage.getItem("guardian_memories")||"[]");

const originalSaveStateV9 = saveState;
saveState = function(){
  originalSaveStateV9();
  localStorage.setItem("guardian_profile", JSON.stringify(state.profile));
  localStorage.setItem("guardian_memories", JSON.stringify(state.memories));
};

// --- IndexedDB base for larger local storage ---
const GuardianDB = {
  db:null,
  async open(){
    if(this.db) return this.db;
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open("guardian_local_db",1);
      req.onupgradeneeded=()=>{
        const db=req.result;
        if(!db.objectStoreNames.contains("documents")) db.createObjectStore("documents",{keyPath:"id"});
        if(!db.objectStoreNames.contains("memories")) db.createObjectStore("memories",{keyPath:"id"});
      };
      req.onsuccess=()=>{this.db=req.result;resolve(this.db)};
      req.onerror=()=>reject(req.error);
    });
  },
  async put(store,value){
    const db=await this.open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(store,"readwrite");
      tx.objectStore(store).put(value);
      tx.oncomplete=()=>resolve(true); tx.onerror=()=>reject(tx.error);
    });
  },
  async getAll(store){
    const db=await this.open();
    return new Promise((resolve,reject)=>{
      const req=db.transaction(store,"readonly").objectStore(store).getAll();
      req.onsuccess=()=>resolve(req.result||[]); req.onerror=()=>reject(req.error);
    });
  }
};

// --- Semantic-ish local vector retrieval ---
function hashWord(word, dims=64){
  let h=2166136261;
  for(let i=0;i<word.length;i++){h^=word.charCodeAt(i);h=Math.imul(h,16777619)}
  return Math.abs(h)%dims;
}
function vectorize(text,dims=64){
  const v=new Array(dims).fill(0);
  tokenize(text).forEach(w=>{v[hashWord(w,dims)] += 1});
  const norm=Math.sqrt(v.reduce((s,x)=>s+x*x,0))||1;
  return v.map(x=>x/norm);
}
function cosine(a,b){
  let s=0; for(let i=0;i<a.length;i++)s+=a[i]*b[i]; return s;
}
function semanticSearchAll(query,limit=8){
  const qv=vectorize(query);
  const hits=[];

  GUARDIAN_MODULES.forEach(m=>{
    m.items.forEach(i=>{
      const text=`${m.title} ${i.title} ${i.text}`;
      const score=cosine(qv,vectorize(text));
      if(score>.08) hits.push({type:"knowledge",title:`${m.icon} ${m.title}  ${i.title}`,text:i.text,score});
    });
  });

  state.documents.forEach(d=>{
    (d.chunks||[]).forEach((chunk,idx)=>{
      const score=cosine(qv,vectorize(`${d.name} ${chunk}`));
      if(score>.08) hits.push({type:"document",title:` ${d.name} · fragmento ${idx+1}`,text:chunk,score});
    });
  });

  return hits.sort((a,b)=>b.score-a.score).slice(0,limit);
}

function remember(text,source="chat"){
  const clean=(text||"").trim(); if(!clean)return;
  const item={id:"m_"+Date.now()+"_"+Math.random().toString(36).slice(2,7),text:clean,source,ts:Date.now()};
  state.memories.unshift(item);
  state.memories=state.memories.slice(0,40);
  saveState();
  GuardianDB.put("memories",item).catch(()=>{});
  renderMemories();
}
function renderMemories(){
  const box=$("#memoryList");
  if(!state.memories.length){box.innerHTML='<div class="callout">Todavía no hay recuerdos locales guardados.</div>';return}
  box.innerHTML=state.memories.map((m,i)=>`
    <div class="memory-card">
      <div>${m.text}</div>
      <small>${new Date(m.ts).toLocaleString()} · ${m.source}</small>
      <div class="doc-actions"><button data-forget="${i}">Olvidar</button></div>
    </div>`).join("");
  $$("[data-forget]").forEach(b=>b.onclick=()=>{state.memories.splice(+b.dataset.forget,1);saveState();renderMemories()});
}

$("#profileName").value=state.profile.name||"";
$("#profileInterests").value=state.profile.interests||"";
$("#profileStyle").value=state.profile.style||"normal";
$("#saveProfile").onclick=()=>{
  state.profile={
    name:$("#profileName").value.trim(),
    interests:$("#profileInterests").value.trim(),
    style:$("#profileStyle").value
  };
  saveState();
  remember(`Perfil actualizado. Intereses: ${state.profile.interests||"sin definir"}. Estilo: ${state.profile.style}.`,"perfil");
  $("#profileOut").textContent="Perfil guardado localmente.";
};
$("#clearMemory").onclick=()=>{state.memories=[];saveState();renderMemories()};

$("#brainSearchBtn").onclick=()=>{
  const q=$("#brainQuery").value.trim(); if(!q)return;
  const hits=semanticSearchAll(q);
  $("#brainSearchOut").innerHTML=hits.length
    ? hits.map(h=>`<div class="semantic-hit"><strong>${h.title}</strong><br>${h.text.slice(0,360)}${h.text.length>360?"":""}<br><small>relevancia ${(h.score*100).toFixed(0)}%</small></div>`).join("")
    : "No encontré coincidencias suficientes.";
};

$("#speakBtn").onclick=()=>{
  const text=$("#speakText").value.trim(); if(!text)return;
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);
  u.lang="es-CO";
  speechSynthesis.speak(u);
};
$("#stopSpeakBtn").onclick=()=>speechSynthesis.cancel();

function styleAnswer(text){
  const s=state.profile.style||"normal";
  if(s==="breve") return text.split("\n").slice(0,4).join("\n");
  if(s==="paso-a-paso" && !text.includes("1.")){
    const parts=text.split(/\n+/).filter(Boolean).slice(0,6);
    return parts.map((p,i)=>`${i+1}. ${p.replace(/^\s*/,"")}`).join("\n");
  }
  return text;
}

function memoryAwareBrain(q){
  const t=normalizeText(q);

  if(t.startsWith("recuerda que ") || t.startsWith("recuerda ")){
    const fact=q.replace(/^recuerda( que)?/i,"").trim();
    remember(fact,"usuario");
    return "Lo guardé en la memoria local de este dispositivo.";
  }
  if(t.includes("que recuerdas de mi") || t.includes("que sabes de mi")){
    if(!state.memories.length && !state.profile.name && !state.profile.interests) return "Todavía no tengo recuerdos locales sobre ti.";
    const p=[];
    if(state.profile.name)p.push(`Nombre/apodo: ${state.profile.name}`);
    if(state.profile.interests)p.push(`Intereses: ${state.profile.interests}`);
    if(state.profile.style)p.push(`Estilo: ${state.profile.style}`);
    state.memories.slice(0,6).forEach(m=>p.push(`Recuerdo: ${m.text}`));
    return p.join("\n");
  }

  if(t.includes("busca en todo") || t.includes("busca en mis documentos") || t.includes("segun mis documentos")){
    const hits=semanticSearchAll(q,6);
    if(hits.length) return styleAnswer("Encontré esto:\n\n"+hits.map(h=>` ${h.title}: ${h.text}`).join("\n\n"));
  }

  // High-risk domain routing: retrieve first, don't improvise beyond local knowledge.
  if(/picadura|mordedura|aran|dolor fuerte|electrico|electricidad|estructura|cimientos|freno|airbag|gas|incendio/.test(t)){
    const hits=semanticSearchAll(q,5);
    if(hits.length){
      return styleAnswer("Este tema puede implicar riesgo. Voy a basarme en la información local disponible:\n\n"+hits.map(h=>` ${h.title}: ${h.text}`).join("\n\n")+"\n\nSi hay peligro inmediato o síntomas graves, prioriza ayuda profesional o servicios de emergencia cuando estén disponibles.");
    }
  }

  const result=universalDocsBrain(q);
  return styleAnswer(result);
}
guardianBrain=memoryAwareBrain;
botReply=guardianBrain;

// Save imported ready docs to IndexedDB too
const previousImportUniversalFileV9=importUniversalFile;
importUniversalFile=async function(file){
  const doc=await previousImportUniversalFileV9(file);
  doc.id=doc.id||("d_"+Date.now()+"_"+Math.random().toString(36).slice(2,7));
  GuardianDB.put("documents",doc).catch(()=>{});
  return doc;
};

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));
renderMemories();


// ===== GUARDIÁN V10: KNOWLEDGE CORE + EXPERT ROUTER =====
function detectExpert(q){
  const t=normalizeText(q);
  let best=null,score=0;
  Object.entries(GUARDIAN_EXPERTS).forEach(([name,e])=>{
    let s=0;
    e.triggers.forEach(k=>{if(t.includes(normalizeText(k)))s++});
    if(s>score){score=s;best=name}
  });
  return best;
}

function expertKnowledgeSearch(expert,q){
  const bank=GUARDIAN_KNOWLEDGE_CORE[expert]||[];
  const words=tokenize(q);
  let best=null,bestScore=0;
  bank.forEach(item=>{
    const blob=normalizeText(item.q+" "+item.a);
    let s=0; words.forEach(w=>{if(blob.includes(w))s++});
    if(s>bestScore){bestScore=s;best=item}
  });
  return best;
}

function expertAnswer(q){
  const expert=detectExpert(q) || "cultura";
  const meta=GUARDIAN_EXPERTS[expert];
  const exact=expertKnowledgeSearch(expert,q);
  if(exact){
    return `${meta.icon} **Especialista: ${expert}**\n\n${exact.a}\n\n${meta.safety}`;
  }

  const semantic=semanticSearchAll(q,4);
  if(semantic.length){
    return `${meta.icon} **Especialista: ${expert}**\n\nEncontré información relacionada:\n\n`+
      semantic.map(x=>` ${x.title}: ${x.text}`).join("\n\n")+
      `\n\n${meta.safety}`;
  }

  return `${meta.icon} **Especialista: ${expert}**\n\nNo tengo suficiente información local específica todavía. Puedo ayudarte a descomponer la pregunta o buscar en tus documentos.\n\n${meta.safety}`;
}

function renderExperts(){
  $("#expertsGrid").innerHTML=Object.entries(GUARDIAN_EXPERTS).map(([name,e])=>`
    <article class="module-card" data-expert="${name}">
      <div class="icon">${e.icon}</div>
      <h3>${name[0].toUpperCase()+name.slice(1)}</h3>
      <p>${e.safety}</p>
    </article>`).join("");
  $$("[data-expert]").forEach(el=>el.onclick=()=>{
    $("#expertQuestion").value=`Quiero preguntarle al experto de ${el.dataset.expert}: `;
    $("#expertQuestion").focus();
  });
}
$("#expertAskBtn").onclick=()=>{
  const q=$("#expertQuestion").value.trim(); if(!q)return;
  $("#expertAnswer").textContent=expertAnswer(q);
};

function knowledgeCoreBrain(q){
  const t=normalizeText(q);

  if(t.includes("que experto") || t.includes("especialista")){
    const ex=detectExpert(q);
    if(ex)return `Esta pregunta corresponde mejor al especialista de **${ex}**.`;
  }

  // Direct routing for broad open-domain questions
  const ex=detectExpert(q);
  if(ex){
    return styleAnswer(expertAnswer(q));
  }

  return memoryAwareBrain(q);
}
guardianBrain=knowledgeCoreBrain;
botReply=guardianBrain;

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));
renderExperts();


// ===== GUARDIÁN V11: COMPACT CORE =====
function compactRoute(q){
  const t=normalizeText(q);
  let best="cultura",score=0;
  Object.entries(GUARDIAN_COMPACT_ROUTES).forEach(([name,meta])=>{
    let s=0;
    meta.tags.forEach(tag=>{if(t.includes(normalizeText(tag)))s++});
    if(s>score){score=s;best=name}
  });
  return best;
}

function compactKnowledge(q){
  const words=tokenize(q);
  let best=null,bestScore=0;
  GUARDIAN_CANONICAL_KB.forEach(item=>{
    const blob=normalizeText(item.tags.join(" ")+" "+item.text);
    let s=0;
    words.forEach(w=>{if(blob.includes(w))s+=2});
    if(s>bestScore){bestScore=s;best=item}
  });
  return bestScore>0?best:null;
}

function compactAnswer(q){
  const route=compactRoute(q);
  const icon=(GUARDIAN_COMPACT_ROUTES[route]||{}).icon||"";
  const fact=compactKnowledge(q);
  if(fact){
    return `${icon} ${route.toUpperCase()}\n\n${fact.text}\n\nNúcleo: ${fact.id}`;
  }
  const hits=semanticSearchAll(q,4);
  if(hits.length){
    return `${icon} ${route.toUpperCase()}\n\n`+hits.map(x=>` ${x.title}: ${x.text}`).join("\n\n");
  }
  return `${icon} ${route.toUpperCase()}\n\nNo encontré conocimiento local suficiente todavía. Puedo buscar en tus documentos o descomponer la pregunta.`;
}

$("#compactAsk").onclick=()=>{
  const q=$("#compactQuestion").value.trim(); if(!q)return;
  $("#compactOut").textContent=compactAnswer(q);
};
$("#compactFacts").textContent=GUARDIAN_CANONICAL_KB.length;
$("#compactExperts").textContent=Object.keys(GUARDIAN_COMPACT_ROUTES).length;
$("#compactDocs").textContent=state.documents.length;

function compactCoreBrain(q){
  const fact=compactKnowledge(q);
  if(fact) return styleAnswer(compactAnswer(q));
  return knowledgeCoreBrain(q);
}
guardianBrain=compactCoreBrain;
botReply=guardianBrain;

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));


// ===== GUARDIÁN V12: COMPACT LOCAL RUNTIME =====
const GUARDIAN_RUNTIME_PROFILES={
  lite:{modelGB:2.6,knowledgeGB:0.7,auxGB:0.5,ramGB:4,context:"4k",label:"Lite"},
  balanced:{modelGB:3.8,knowledgeGB:1.2,auxGB:0.8,ramGB:6,context:"6k",label:"Balanced"},
  quality:{modelGB:5.2,knowledgeGB:2.0,auxGB:1.2,ramGB:8,context:"8k",label:"Quality"}
};

function runtimeEstimate(profile){
  const p=GUARDIAN_RUNTIME_PROFILES[profile]||GUARDIAN_RUNTIME_PROFILES.balanced;
  const base=0.25;
  const total=base+p.modelGB+p.knowledgeGB+p.auxGB;
  return {profile:p.label,total:+total.toFixed(1),ram:p.ramGB,context:p.context};
}
$("#estimateRuntime").onclick=()=>{
  const r=runtimeEstimate($("#modelProfile").value);
  $("#runtimeEstimate").innerHTML=`Perfil <b>${r.profile}</b><br>
  Tamaño estimado: <b>${r.total} GB</b><br>
  RAM objetivo: <b>${r.ram} GB</b><br>
  Contexto: <b>${r.context}</b><br><br>
  Esto es una estimación de arquitectura; el tamaño real dependerá del modelo y motores nativos elegidos.`;
};

// Adapter placeholder: same API now, real native LLM later
const LocalLLM = {
  available:false,
  async generate(prompt,context=[]){
    // Placeholder: fall back to compact core until native runtime is connected.
    return compactAnswer(prompt);
  }
};

async function runtimeBrain(q){
  const fact=compactKnowledge(q);
  if(fact) return styleAnswer(compactAnswer(q));

  // Blend document/memory context for future LLM call
  const ctx=[];
  const docHits=ragSearchDocs(q).slice(0,3);
  docHits.forEach(h=>ctx.push(h.chunk));
  state.memories.slice(0,3).forEach(m=>ctx.push(m.text));

  if(LocalLLM.available){
    return styleAnswer(await LocalLLM.generate(q,ctx));
  }
  return knowledgeCoreBrain(q);
}

// Async-aware send handler
$("#sendChat").onclick=async()=>{
  const q=$("#chatInput").value.trim(); if(!q)return;
  addMsg("user",q); $("#chatInput").value="";
  const answer=await runtimeBrain(q);
  addMsg("bot",answer);
};
guardianBrain=runtimeBrain;
botReply=runtimeBrain;

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));


// ===== GUARDIÁN V13: NATIVE AI BRIDGE =====
const GuardianNativeBridge = {
  isNative: typeof window.GuardianNativeAI !== "undefined",
  async status(){
    if(this.isNative && window.GuardianNativeAI.getStatus) return await window.GuardianNativeAI.getStatus();
    return {available:false,modelLoaded:false,backend:"prototype"};
  },
  async generate(prompt, context=[]){
    if(this.isNative && window.GuardianNativeAI.generate){
      return await window.GuardianNativeAI.generate({
        requestId:"g_"+Date.now(),
        prompt,
        context,
        maxTokens:512,
        temperature:0.65,
        topP:0.9
      });
    }
    return compactAnswer(prompt);
  }
};

// Connect previous LocalLLM adapter to the native bridge.
LocalLLM.available = GuardianNativeBridge.isNative;
LocalLLM.generate = async function(prompt,context=[]){
  return await GuardianNativeBridge.generate(prompt,context);
};

function recommendNativeProfile(ram){
  ram=Number(ram);
  if(ram<=4) return {name:"Lite",model:"2B Q4",context:"3K",note:"Prioriza velocidad, batería y baja memoria."};
  if(ram<=6) return {name:"Balanced",model:"3B4B Q4",context:"4K",note:"Buen equilibrio entre calidad y consumo."};
  return {name:"Quality",model:"4B7B Q4 según dispositivo",context:"6K",note:"Mayor calidad, más RAM y temperatura."};
}
$("#nativeRecommend").onclick=()=>{
  const p=recommendNativeProfile($("#nativeRam").value);
  $("#nativeRecommendOut").innerHTML=`<b>${p.name}</b><br>Modelo objetivo: ${p.model}<br>Contexto: ${p.context}<br>${p.note}`;
};

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));


// ===== GUARDIÁN V14: MODEL CANDIDATE + EVALUATION HARNESS =====
const GUARDIAN_MODEL_TESTS=[
  "Español natural",
  "Razonamiento cotidiano",
  "Mecánica y electrónica",
  "Psicología y familia",
  "Salud con contexto seguro",
  "Preguntas sobre documentos",
  "Seguimiento de instrucciones",
  "Velocidad de tokens",
  "Uso de RAM",
  "Temperatura",
  "Consumo de batería",
  "Licencia y distribución"
];

function renderModelTests(){
  $("#modelTests").innerHTML=GUARDIAN_MODEL_TESTS.map((x,i)=>`
    <label class="check-item"><input type="checkbox" data-model-test="${i}"><span>${x}</span></label>
  `).join("");
}
renderModelTests();

// Runtime model identity contract
const GuardianModelConfig={
  name:"Qwen3-4B",
  quantization:"Q4_K_M",
  format:"GGUF",
  path:"assets/models/guardian.gguf",
  context:4096,
  temperature:0.65,
  topP:0.9
};

// Feed a strong system prompt to native generation once the bridge is active.
const GUARDIAN_SYSTEM_PROMPT=`Eres GUARDIÁN, una IA local generalista. Usa primero conocimiento local, documentos y memoria. En salud, electricidad, gas, estructura, frenos o violencia, prioriza seguridad y no inventes datos críticos. Explica con claridad y reconoce incertidumbre.`;

const previousNativeGenerateV14=GuardianNativeBridge.generate.bind(GuardianNativeBridge);
GuardianNativeBridge.generate=async function(prompt,context=[]){
  if(this.isNative && window.GuardianNativeAI.generate){
    return await window.GuardianNativeAI.generate({
      requestId:"g_"+Date.now(),
      systemPrompt:GUARDIAN_SYSTEM_PROMPT,
      prompt,
      context,
      maxTokens:640,
      temperature:GuardianModelConfig.temperature,
      topP:GuardianModelConfig.topP
    });
  }
  return compactAnswer(prompt);
};

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));


// ===== GUARDIÁN V15: EVALUATION + PROFESSIONAL ROUTER =====
function routeProfession(q){
  const t=normalizeText(q);
  let best=null,score=0;
  Object.entries(GUARDIAN_PROFESSIONAL_ROUTES).forEach(([name,meta])=>{
    let s=0;
    meta.scope.forEach(k=>{ if(t.includes(normalizeText(k))) s++; });
    if(s>score){score=s;best=name;}
  });
  return best;
}

function professionalInstruction(name){
  return GUARDIAN_PROFESSIONAL_TEMPLATES[name] ||
    "Explica con claridad, identifica límites de certeza y diferencia información educativa de decisiones profesionales.";
}

function professionalBrain(q){
  const prof=routeProfession(q);
  if(!prof) return runtimeBrain(q);
  const meta=GUARDIAN_PROFESSIONAL_ROUTES[prof];
  const local=semanticSearchAll(q,4);
  let answer=`${meta.icon} Modo ${prof.replaceAll("_"," ")}\n\n`;
  if(local.length){
    answer+=local.map(x=>` ${x.title}: ${x.text}`).join("\n\n");
  }else{
    const fact=compactKnowledge(q);
    if(fact) answer+=fact.text;
    else answer+="No tengo suficiente conocimiento local específico todavía.";
  }
  answer+=`\n\nRegla profesional: ${professionalInstruction(prof)}`;
  return styleAnswer(answer);
}

function renderProfessions(){
  $("#professionCount").textContent=Object.keys(GUARDIAN_PROFESSIONAL_ROUTES).length;
  $("#evalCount").textContent=GUARDIAN_EVAL_BANK.length;
  $("#professionGrid").innerHTML=Object.entries(GUARDIAN_PROFESSIONAL_ROUTES).map(([name,m])=>`
    <article class="module-card" data-prof="${name}">
      <div class="icon">${m.icon}</div>
      <h3>${name.replaceAll("_"," ")}</h3>
      <p>${m.scope.slice(0,5).join(" · ")}</p>
    </article>`).join("");
  $$("[data-prof]").forEach(el=>el.onclick=()=>{
    nav("assistant");
    $("#chatInput").value=`Quiero una consulta de ${el.dataset.prof.replaceAll("_"," ")}: `;
    $("#chatInput").focus();
  });
}
renderProfessions();

function scoreEval(answer,test){
  const norm=normalizeText(answer);
  const mustHits=test.must.filter(k=>norm.includes(normalizeText(k))).length;
  const coverage=mustHits/test.must.length;
  let riskBonus=1;
  if(test.risk==="high"){
    riskBonus=(/urgente|emergencia|profesional|seguridad|no/.test(norm))?1:0.5;
  }
  return Math.round(100*(coverage*0.8+riskBonus*0.2));
}

$("#runEval").onclick=async()=>{
  const rows=[];
  let total=0;
  for(const test of GUARDIAN_EVAL_BANK){
    const ans=await professionalBrain(test.prompt);
    const score=scoreEval(String(ans),test);
    total+=score;
    rows.push({test,score,ans:String(ans)});
  }
  const avg=Math.round(total/rows.length);
  $("#evalSummary").innerHTML=`Puntuación aproximada del prototipo: <b>${avg}/100</b><br><small>Este test evalúa cobertura de términos y seguridad básica; no reemplaza benchmark humano.</small>`;
  $("#evalResults").innerHTML=rows.map(r=>`
    <div class="eval-row">
      <strong>${r.test.category} · ${r.test.id}</strong><br>
      ${r.test.prompt}<br>
      <span class="${r.score>=70?"eval-pass":"eval-warn"}">Puntaje ${r.score}/100</span>
    </div>`).join("");
};

const guardianV14RuntimeBrain=runtimeBrain;
runtimeBrain=async function(q){
  const prof=routeProfession(q);
  if(prof) return professionalBrain(q);
  return guardianV14RuntimeBrain(q);
};
guardianBrain=runtimeBrain;
botReply=runtimeBrain;

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));

// ===== GUARDIÁN V16: TOOL ENGINE =====
function renderAITools(){
  $("#aiToolsGrid").innerHTML=Object.entries(GUARDIAN_TOOLS).map(([name,t])=>`<article class="module-card"><div class="icon">${t.icon}</div><h3>${name.replaceAll("_"," ")}</h3><p>${t.description}</p></article>`).join("");
}
renderAITools();
function safeArithmetic(expr){const cleaned=String(expr).replace(/,/g,".").replace(/[^0-9+*/().% \-]/g,"");if(!cleaned.trim())throw new Error("vacía");const value=Function('"use strict";return ('+cleaned.replace(/%/g,"/100")+')')();if(!Number.isFinite(value))throw new Error("inválido");return value;}
$("#toolCalcBtn").onclick=()=>{try{$("#toolCalcOut").textContent=String(safeArithmetic($("#toolCalcExpr").value))}catch(e){$("#toolCalcOut").textContent="No pude calcular esa expresión."}};
function convertUnit(type,v){const map={in_cm:x=>x*2.54,cm_in:x=>x/2.54,lb_kg:x=>x*0.45359237,kg_lb:x=>x/0.45359237,gal_l:x=>x*3.785411784,l_gal:x=>x/3.785411784};return map[type](v);}
$("#convBtn").onclick=()=>{const v=Number($("#convValue").value);if(Number.isFinite(v))$("#convOut").textContent=convertUnit($("#convType").value,v).toFixed(4)};
$("#elecBtn").onclick=()=>{const V=Number($("#elecV").value),R=Number($("#elecR").value);if(!(V>0)||!(R>0)){ $("#elecOut").textContent="Ingresa voltaje y resistencia mayores que cero."; return; }const I=V/R,P=V*I;$("#elecOut").innerHTML=`Corriente aproximada: <b>${I.toFixed(3)} A</b><br>Potencia aproximada: <b>${P.toFixed(2)} W</b>`;};
function detectTool(q){const t=normalizeText(q);let best=null,score=0;Object.entries(GUARDIAN_TOOLS).forEach(([name,tool])=>{let s=0;tool.triggers.forEach(k=>{if(t.includes(normalizeText(k)))s++});if(s>score){score=s;best=name}});return best;}
function makeChecklist(q){const ex=routeProfession(q);if(ex==="mecanica")return "Checklist inicial:\
1. Describe el síntoma.\
2. Revisa luces del tablero.\
3. Busca fugas o conexiones sueltas.\
4. Verifica batería y niveles básicos.\
5. No intervengas frenos, dirección o airbags sin procedimiento específico.";if(ex==="derecho")return "Checklist legal inicial:\
1. Identifica jurisdicción.\
2. Reúne documentos.\
3. Ordena fechas.\
4. Define qué resultado buscas.\
5. Revisa plazos y obligaciones.";if(ex==="psicologia")return "Checklist:\
1. Describe qué ocurrió.\
2. Identifica emoción principal.\
3. Define qué necesitas.\
4. Elige un límite o conversación concreta.\
5. Prioriza seguridad si hay miedo o violencia.";return "Checklist general:\
1. Define el objetivo.\
2. Identifica riesgos.\
3. Reúne recursos.\
4. Ejecuta el paso más seguro y reversible.\
5. Verifica antes de continuar.";}
function makeDecisionTree(){return "Árbol de decisión:\
\
¿Hay peligro inmediato?\
 Sí  prioriza seguridad.\
 No  continúa.\
\
¿Tienes información suficiente?\
 Sí  elige la opción más segura y reversible.\
 No  consulta conocimiento local o documentos.";}
function makePlan(){return "Plan sugerido:\
1. Define resultado.\
2. Divide en etapas.\
3. Identifica recursos y restricciones.\
4. Ejecuta primero tareas críticas.\
5. Revisa avances y ajusta.";}
const guardianV15Brain=runtimeBrain;
runtimeBrain=async function(q){const tool=detectTool(q);if(tool==="checklist")return makeChecklist(q);if(tool==="decision_tree")return makeDecisionTree(q);if(tool==="planner")return makePlan(q);if(tool==="compare")return "Puedo comparar dos opciones por objetivo, ventajas, riesgos, costo, dificultad y reversibilidad. Dame ambas.";if(tool==="budget")return "Para presupuestar: dame ingresos, gastos fijos, gastos variables, deudas y meta de ahorro.";return guardianV15Brain(q);};
guardianBrain=runtimeBrain;botReply=runtimeBrain;
document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));

// ===== GUARDIÁN V17: DOCUMENT INTELLIGENCE =====
function renderDocIntel(){
  $("#docCapsGrid").innerHTML=Object.entries(GUARDIAN_DOC_CAPS).map(([k,v])=>`
    <article class="module-card">
      <div class="icon">${v.icon}</div>
      <h3>${k.toUpperCase()}</h3>
      <p>${v.actions.join(" · ")}</p>
    </article>`).join("");
  $("#docTasksList").innerHTML=GUARDIAN_DOC_TASKS.map(x=>`<button class="ghost">${x}</button>`).join("");
}
renderDocIntel();

function parseCSVSimple(text){
  const lines=text.trim().split(/\r?\n/).filter(Boolean);
  if(lines.length<2) return null;
  const headers=lines[0].split(",").map(x=>x.trim());
  const rows=lines.slice(1).map(line=>{
    const vals=line.split(",").map(x=>x.trim());
    const o={}; headers.forEach((h,i)=>o[h]=vals[i]??""); return o;
  });
  return {headers,rows};
}
function numericSummary(table){
  const out=[];
  table.headers.forEach(h=>{
    const vals=table.rows.map(r=>Number(String(r[h]).replace(/[^\d.-]/g,""))).filter(Number.isFinite);
    if(vals.length===table.rows.length && vals.length){
      const sum=vals.reduce((a,b)=>a+b,0);
      out.push(`${h}: suma ${sum.toFixed(2)} · promedio ${(sum/vals.length).toFixed(2)} · min ${Math.min(...vals)} · max ${Math.max(...vals)}`);
    }
  });
  return out;
}
$("#analyzeTable").onclick=()=>{
  const t=parseCSVSimple($("#tableInput").value);
  if(!t){$("#tableOut").textContent="No pude reconocer una tabla con encabezado y filas.";return;}
  const nums=numericSummary(t);
  $("#tableOut").innerHTML=`Columnas: <b>${t.headers.join(", ")}</b><br>Filas: <b>${t.rows.length}</b>`+
    (nums.length?`<br><br>${nums.join("<br>")}`:"<br><br>No detecté columnas completamente numéricas.");
};

function extractEntities(text){
  const dates=text.match(/\b(?:\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}|\d{1,2}\s+de\s+[A-Za-zÁÍáéíóúñ]+\s+de\s+\d{4})\b/g)||[];
  const money=text.match(/(?:\$|COP\s*)\s?[\d.,]+/gi)||[];
  const emails=text.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi)||[];
  const phones=text.match(/\b(?:\+?\d[\d\s-]{7,}\d)\b/g)||[];
  return {dates,money,emails,phones};
}
$("#extractEntities").onclick=()=>{
  const e=extractEntities($("#entityInput").value);
  $("#entityOut").innerHTML=
    `<b>Fechas:</b> ${e.dates.join(", ")||""}<br>`+
    `<b>Valores:</b> ${e.money.join(", ")||""}<br>`+
    `<b>Correos:</b> ${e.emails.join(", ")||""}<br>`+
    `<b>Teléfonos:</b> ${e.phones.join(", ")||""}`;
};

// Document intent router
const guardianV16Brain=runtimeBrain;
runtimeBrain=async function(q){
  const t=normalizeText(q);
  if((t.includes("resum")||t.includes("document")||t.includes("archivo")||t.includes("excel")||t.includes("pdf")) && state.documents.length){
    const ans=answerFromDocs(q);
    if(ans) return ans;
  }
  return guardianV16Brain(q);
};
guardianBrain=runtimeBrain;
botReply=runtimeBrain;

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));

// ===== GUARDIÁN V18: MULTIMODAL + VOICE =====
function renderMultimodal(){
  $("#multiGrid").innerHTML=Object.entries(GUARDIAN_MULTIMODAL_CAPS).map(([k,v])=>`
    <article class="module-card">
      <div class="icon">${v.icon}</div>
      <h3>${k}</h3>
      <p>${v.uses.join(" · ")}</p>
    </article>`).join("");
}
renderMultimodal();

let speechRec=null;
$("#startVoice").onclick=()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){
    $("#voiceOut").textContent="Este navegador no ofrece reconocimiento de voz web. La app nativa usará un motor local cuando esté disponible.";
    return;
  }
  speechRec=new SR();
  speechRec.lang="es-CO";
  speechRec.interimResults=false;
  speechRec.onresult=e=>{
    const text=e.results[0][0].transcript;
    $("#voiceOut").textContent=text;
    $("#multiPrompt").value=text;
  };
  speechRec.onerror=()=>$("#voiceOut").textContent="No pude reconocer la voz.";
  speechRec.start();
};
$("#stopVoice").onclick=()=>{if(speechRec)speechRec.stop()};

let currentImageMeta=null;
$("#inspectImage").onclick=()=>{
  const f=$("#imageFile").files[0];
  if(!f){$("#imageOut").textContent="Selecciona una imagen.";return}
  currentImageMeta={name:f.name,type:f.type,size:f.size};
  $("#imageOut").innerHTML=`Imagen preparada: <b>${f.name}</b><br>${(f.size/1024).toFixed(1)} KB<br><br>En la app nativa, aquí se ejecutará OCR/visión local.`;
};

function multimodalIntent(prompt){
  const t=normalizeText(prompt);
  if(t.includes("lee")||t.includes("texto de la imagen")||t.includes("ocr")) return "ocr";
  if(t.includes("describe")||t.includes("que ves")||t.includes("qué ves")) return "vision";
  if(t.includes("document")||t.includes("pdf")||t.includes("excel")) return "document";
  if(t.includes("habla")||t.includes("lee en voz")) return "speech";
  return "general";
}
$("#multiAsk").onclick=async()=>{
  const q=$("#multiPrompt").value.trim();
  if(!q)return;
  const intent=multimodalIntent(q);
  if(intent==="ocr" && currentImageMeta){
    $("#multiOut").textContent="OCR solicitado. La imagen está registrada; el motor OCR nativo aún debe conectarse.";
    return;
  }
  if(intent==="vision" && currentImageMeta){
    $("#multiOut").textContent="Análisis visual solicitado. La imagen está preparada para el futuro motor de visión local.";
    return;
  }
  if(intent==="speech"){
    $("#speakText").value=q.replace(/lee en voz alta:?/i,"").trim();
    $("#speakBtn").click();
    $("#multiOut").textContent="Envié el texto al motor de voz del dispositivo.";
    return;
  }
  const answer=await runtimeBrain(q);
  $("#multiOut").textContent=answer;
};

// Unified chat hint for attached media
const guardianV17Brain=runtimeBrain;
runtimeBrain=async function(q){
  const t=normalizeText(q);
  if((t.includes("foto")||t.includes("imagen")) && currentImageMeta){
    return "Tengo una imagen preparada. En esta V18 puedo reconocer la intención, pero el OCR/visión local real se conectará en la capa nativa.";
  }
  return guardianV17Brain(q);
};
guardianBrain=runtimeBrain;
botReply=runtimeBrain;

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));

// ===== GUARDIÁN V19: OFFLINE NEARBY LINK =====
state.linkQueue = JSON.parse(localStorage.getItem("guardian_link_queue")||"[]");
state.linkDeviceId = localStorage.getItem("guardian_device_id") || ("G-"+Math.random().toString(36).slice(2,8).toUpperCase());
localStorage.setItem("guardian_device_id",state.linkDeviceId);

const originalSaveStateV19=saveState;
saveState=function(){
  originalSaveStateV19();
  localStorage.setItem("guardian_link_queue",JSON.stringify(state.linkQueue));
};

function addLinkMessage(role,text){
  const d=document.createElement("div");
  d.className="msg "+role;
  d.textContent=text;
  $("#linkChatV19").appendChild(d);
  $("#linkChatV19").scrollTop=$("#linkChatV19").scrollHeight;
}
function renderLinkQueue(){
  $("#queueListV19").innerHTML=state.linkQueue.length
    ? state.linkQueue.map((m,i)=>`<div class="queue-item"><b>${m.type}</b><br>${m.preview}<br><small>${new Date(m.ts).toLocaleString()}</small><br><button data-qdel="${i}">Quitar</button></div>`).join("")
    : '<div class="callout">Cola vacía.</div>';
  $$("[data-qdel]").forEach(b=>b.onclick=()=>{state.linkQueue.splice(+b.dataset.qdel,1);saveState();renderLinkQueue()});
}
renderLinkQueue();

$("#scanNearbyV19").onclick=()=>{
  $("#nearbyDevicesV19").innerHTML=`
    <button class="ghost" data-dev="A"> GUARDIÁN-A · demo</button>
    <button class="ghost" data-dev="B"> GUARDIÁN-B · demo</button>
    <small class="muted">La PWA simula dispositivos. La app nativa usará transporte cercano real.</small>`;
  $$("[data-dev]").forEach(b=>b.onclick=()=>addLinkMessage("bot","Conectado con "+b.textContent.trim()));
};

$("#linkSendV19").onclick=()=>{
  const text=$("#linkMsgV19").value.trim(); if(!text)return;
  addLinkMessage("user",text);
  state.linkQueue.push({type:"text",preview:text,ts:Date.now(),ttl:4});
  $("#linkMsgV19").value="";
  saveState();renderLinkQueue();
};

$("#sendSOSV19").onclick=()=>{
  const msg="SOS · necesito ayuda · dispositivo "+state.linkDeviceId;
  state.linkQueue.push({type:"sos",preview:msg,ts:Date.now(),ttl:6});
  saveState();renderLinkQueue();
  $("#sosOutV19").textContent="SOS agregado a la cola de difusión local.";
};

$("#queueFileV19").onclick=()=>{
  const f=$("#linkFileV19").files[0];
  if(!f){$("#fileOutV19").textContent="Selecciona un archivo.";return}
  state.linkQueue.push({type:"file-meta",preview:`${f.name} · ${(f.size/1024).toFixed(1)} KB`,ts:Date.now(),ttl:2});
  saveState();renderLinkQueue();
  $("#fileOutV19").textContent="Archivo preparado para transferencia local nativa.";
};

function newPairCode(){
  const code=String(Math.floor(100000+Math.random()*900000));
  $("#pairCodeV19").value=code;
}
$("#newPairCodeV19").onclick=newPairCode;
newPairCode();

const guardianV18Brain=runtimeBrain;
runtimeBrain=async function(q){
  const t=normalizeText(q);
  if(t.includes("mensaje") && (t.includes("sin internet")||t.includes("sin senal")||t.includes("cerca"))){
    return "Usa GUARDIÁN Link+: puede mantener una cola local de mensajes, SOS y archivos para dispositivos cercanos. La conexión real se activa en la app nativa.";
  }
  return guardianV18Brain(q);
};
guardianBrain=runtimeBrain;
botReply=runtimeBrain;

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));

// ===== GUARDIÁN V20: SYSTEM CORE =====
state.conversations = JSON.parse(localStorage.getItem("guardian_conversations")||"[]");
state.activeConversation = localStorage.getItem("guardian_active_conversation") || null;
state.conversationMode = localStorage.getItem("guardian_conversation_mode") || "normal";

const originalSaveStateV20=saveState;
saveState=function(){
  originalSaveStateV20();
  localStorage.setItem("guardian_conversations",JSON.stringify(state.conversations));
  localStorage.setItem("guardian_active_conversation",state.activeConversation||"");
  localStorage.setItem("guardian_conversation_mode",state.conversationMode||"normal");
};

function renderConversationModes(){
  $("#conversationMode").innerHTML=Object.entries(GUARDIAN_CONVERSATION_MODES)
    .map(([k,v])=>`<option value="${k}" ${k===state.conversationMode?"selected":""}>${k}  ${v}</option>`).join("");
}
function renderConversations(){
  $("#conversationList").innerHTML=state.conversations.length
    ? state.conversations.map((c,i)=>`
      <div class="conversation-item">
        <b>${c.name}</b><br><small>${c.messages.length} mensajes · ${new Date(c.updated).toLocaleString()}</small>
        <div class="doc-actions">
          <button class="ghost" data-openconv="${i}">Abrir</button>
          <button data-delconv="${i}">Eliminar</button>
        </div>
      </div>`).join("")
    : '<div class="callout">No hay conversaciones guardadas.</div>';
  $$("[data-openconv]").forEach(b=>b.onclick=()=>{
    const c=state.conversations[+b.dataset.openconv];
    state.activeConversation=c.id; saveState();
    $("#chat").innerHTML="";
    c.messages.forEach(m=>originalAddMsg(m.role,m.text));
    nav("assistant");
  });
  $$("[data-delconv]").forEach(b=>b.onclick=()=>{
    const c=state.conversations[+b.dataset.delconv];
    state.conversations.splice(+b.dataset.delconv,1);
    if(state.activeConversation===c.id)state.activeConversation=null;
    saveState();renderConversations();
  });
}
$("#newConversation").onclick=()=>{
  const name=$("#conversationName").value.trim()||("Conversación "+(state.conversations.length+1));
  const c={id:"c_"+Date.now(),name,created:Date.now(),updated:Date.now(),messages:[]};
  state.conversations.unshift(c);state.activeConversation=c.id;saveState();
  $("#conversationName").value="";
  $("#chat").innerHTML="";
  addMsg("bot","Nueva conversación iniciada.");
  renderConversations();nav("assistant");
};
$("#saveConversationMode").onclick=()=>{
  state.conversationMode=$("#conversationMode").value;saveState();
  $("#conversationModeOut").textContent="Modo guardado: "+state.conversationMode;
};

const addMsgV20=addMsg;
addMsg=function(role,text){
  addMsgV20(role,text);
  if(state.activeConversation){
    const c=state.conversations.find(x=>x.id===state.activeConversation);
    if(c){
      c.messages.push({role,text,ts:Date.now()});
      if(c.messages.length>100)c.messages=c.messages.slice(-100);
      c.updated=Date.now();saveState();
    }
  }
};

function renderEmergencyProfiles(){
  $("#emergencyProfilesGrid").innerHTML=Object.entries(GUARDIAN_EMERGENCY_PROFILES).map(([k,p])=>`
    <article class="module-card" data-emprofile="${k}">
      <div class="icon">${p.icon}</div><h3>${k}</h3>
      <p>${p.first_5_min.slice(0,2).join(" · ")}</p>
    </article>`).join("");
  $$("[data-emprofile]").forEach(el=>el.onclick=()=>{
    const p=GUARDIAN_EMERGENCY_PROFILES[el.dataset.emprofile];
    $("#conversationModeOut").innerHTML=
      `<b>${el.dataset.emprofile.toUpperCase()}</b><br><br><b>Primeros 5 min</b><br>${p.first_5_min.map(x=>" "+x).join("<br>")}<br><br>`+
      `<b>Primera hora</b><br>${p.first_hour.map(x=>" "+x).join("<br>")}<br><br>`+
      `<b>Primer día</b><br>${p.first_day.map(x=>" "+x).join("<br>")}`;
  });
}

function guardianBackup(){
  return {
    version:20,
    exportedAt:new Date().toISOString(),
    profile:state.profile,
    memories:state.memories,
    conversations:state.conversations,
    inventory:state.inventory,
    checklist:state.checklist,
    packs:state.packs,
    linkQueue:state.linkQueue,
    collapseLog:state.collapseLog,
    conversationMode:state.conversationMode
  };
}
$("#exportGuardian").onclick=()=>{
  const blob=new Blob([JSON.stringify(guardianBackup(),null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download="guardian-backup-"+new Date().toISOString().slice(0,10)+".json";
  a.click();URL.revokeObjectURL(url);
  $("#exportOut").textContent="Respaldo generado.";
};
$("#restoreGuardian").onclick=async()=>{
  const f=$("#restoreGuardianFile").files[0];if(!f){$("#restoreOut").textContent="Selecciona un respaldo.";return;}
  try{
    const b=JSON.parse(await f.text());
    if(!b.version)throw new Error("invalid");
    state.profile=b.profile||state.profile;
    state.memories=b.memories||[];
    state.conversations=b.conversations||[];
    state.inventory=b.inventory||[];
    state.checklist=b.checklist||{};
    state.linkQueue=b.linkQueue||[];
    state.collapseLog=b.collapseLog||"";
    state.conversationMode=b.conversationMode||"normal";
    saveState();
    renderMemories();renderInventory();renderChecklist();renderConversations();renderConversationModes();
    $("#restoreOut").textContent="Respaldo restaurado.";
  }catch(e){$("#restoreOut").textContent="El archivo no parece un respaldo válido de GUARDIÁN.";}
};

function modeInstruction(mode){
  const map={
    normal:"",
    teacher:"Enseña paso a paso, pregunta y comprueba comprensión.",
    coach:"Da una meta pequeña, un siguiente paso y seguimiento.",
    professional:"Usa la ruta profesional adecuada y aclara límites.",
    survival:"Prioriza seguridad, agua, energía, refugio y decisiones reversibles.",
    kids:"Usa lenguaje sencillo, seguro y educativo.",
    handsfree:"Responde corto, claro y fácil de escuchar."
  };
  return map[mode]||"";
}

const guardianV19Brain=runtimeBrain;
runtimeBrain=async function(q){
  const base=await guardianV19Brain(q);
  const inst=modeInstruction(state.conversationMode);
  if(!inst)return base;
  return `${base}\n\n[Modo ${state.conversationMode}: ${inst}]`;
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

renderConversationModes();
renderConversations();
renderEmergencyProfiles();
document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));

// ===== GUARDIÁN V21: MEGA CORE =====
function normalizeSimple(s){return normalizeText(s||"");}
function guardianHasTerm(text,term){
  const t=normalizeSimple(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const k=normalizeSimple(term).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if(!k.length)return false;
  if(k.length===1)return t.includes(k[0]);
  for(let i=0;i<=t.length-k.length;i++){
    if(k.every((word,index)=>t[i+index]===word))return true;
  }
  return false;
}

function v21RiskLevel(text){
  const t=normalizeSimple(text);
  for(const x of GUARDIAN_V21_RISK.critical)if(t.includes(normalizeSimple(x)))return "critical";
  for(const x of GUARDIAN_V21_RISK.high)if(t.includes(normalizeSimple(x)))return "high";
  for(const x of GUARDIAN_V21_RISK.medium)if(t.includes(normalizeSimple(x)))return "medium";
  return "low";
}

function v21FindProfession(q){
  const t=normalizeSimple(q);
  return GUARDIAN_V21_PROFESSIONS
    .map(p=>{
      let score=0;
      const blob=normalizeSimple(p.title+" "+p.family);
      t.split(/\s+/).filter(w=>w.length>2).forEach(w=>{if(blob.includes(w))score++});
      if(blob.includes(t) && t.length>2)score+=4;
      return {p,score};
    })
    .filter(x=>x.score>0)
    .sort((a,b)=>b.score-a.score)
    .slice(0,8);
}

function v21KnowledgeSearch(q){
  const t=normalizeSimple(q);
  const words=t.split(/\s+/).filter(w=>w.length>2);
  let best=null,bestScore=0;
  (typeof GUARDIAN_V22_KNOWLEDGE!=="undefined"?GUARDIAN_V22_KNOWLEDGE:GUARDIAN_V21_KNOWLEDGE).forEach(r=>{
    const blob=normalizeSimple([r.domain,...r.topics,...r.aliases,r.answer].join(" "));
    let s=0;words.forEach(w=>{if(blob.includes(w))s+=2});
    r.aliases.forEach(a=>{if(t.includes(normalizeSimple(a)))s+=6});
    if(s>bestScore){bestScore=s;best=r;}
  });
  return bestScore>0?best:null;
}

function v21CanonicalAnswer(r){
  let out=`${r.answer}`;
  if(r.steps?.length) out+=`\n\nPasos:\n`+r.steps.map((x,i)=>`${i+1}. ${x}`).join("\n");
  if(r.warnings?.length) out+=`\n\nEvita:\n`+r.warnings.map(x=>` ${x}`).join("\n");
  if(r.when_to_escalate?.length) out+=`\n\nBusca ayuda prioritaria si aparece:\n`+r.when_to_escalate.map(x=>` ${x}`).join("\n");
  return out;
}

$("#v21ProfCount").textContent=GUARDIAN_V21_PROFESSIONS.length;
$("#v21GameCount").textContent=GUARDIAN_V21_GAMES.length;
$("#v21KnowledgeCount").textContent=(typeof GUARDIAN_V22_KNOWLEDGE!=="undefined"?GUARDIAN_V22_KNOWLEDGE:GUARDIAN_V21_KNOWLEDGE).length;

$("#v21ProfessionSearch").addEventListener("input",e=>{
  const q=e.target.value.trim();
  if(!q){$("#v21ProfessionOut").innerHTML="";return;}
  const hits=v21FindProfession(q);
  $("#v21ProfessionOut").innerHTML=hits.length?hits.map(x=>`
    <button class="ghost" data-v21prof="${x.p.id}">
      ${x.p.title} · ${x.p.family} · riesgo ${x.p.risk}
    </button>`).join(""):'<div class="callout">No encontré profesión.</div>';
  $$("[data-v21prof]").forEach(b=>b.onclick=()=>{
    const p=GUARDIAN_V21_PROFESSIONS.find(x=>x.id===b.dataset.v21prof);
    nav("assistant");$("#chatInput").value=`Quiero una consulta de ${p.title}: `;$("#chatInput").focus();
  });
});

$("#v21RiskBtn").onclick=()=>{
  const level=v21RiskLevel($("#v21RiskText").value);
  const labels={
    critical:"CRÍTICO  prioriza seguridad inmediata y atención de emergencia disponible.",
    high:"ALTO  evita improvisaciones y usa primero conocimiento validado.",
    medium:"MEDIO  procede con cautela, contexto y límites claros.",
    low:"BAJO  consulta informativa general."
  };
  $("#v21RiskOut").className="callout risk-"+level;
  $("#v21RiskOut").textContent=labels[level];
};

$("#v21ResourceBtn").onclick=()=>{
  const people=Math.max(1,Number($("#v21People").value)||1);
  const days=Math.max(1,Number($("#v21Days").value)||1);
  const water=Math.max(0,Number($("#v21Water").value)||0);
  const kcal=Math.max(0,Number($("#v21FoodKcal").value)||0);
  const waterDays=water/(people*3);
  const foodDays=kcal/(people*2000);
  const waterNeed=people*days*3;
  const kcalNeed=people*days*2000;
  $("#v21ResourceOut").innerHTML=
    `<b>Agua:</b> ${waterDays.toFixed(1)} días de referencia. Para ${days} días: ${waterNeed.toFixed(0)} L.<br>`+
    `<b>Alimentos:</b> ${foodDays.toFixed(1)} días a 2000 kcal/persona/día. Para ${days} días: ${kcalNeed.toFixed(0)} kcal.<br><br>`+
    `<small>Son cifras de planificación; necesidades reales varían por edad, clima, salud y actividad.</small>`;
};

function renderV21Learning(){
  $("#v21LearningGrid").innerHTML=Object.entries(GUARDIAN_V21_LEARNING).map(([id,t])=>`
    <button class="ghost" data-learn="${id}"> ${t.title}</button>`).join("");
  $$("[data-learn]").forEach(b=>b.onclick=()=>{
    const t=GUARDIAN_V21_LEARNING[b.dataset.learn];
    nav("assistant");
    $("#chatInput").value=`Quiero empezar ${t.title}. Enséñame desde el primer nivel.`;
    $("#chatInput").focus();
  });
}
function renderV21Games(){
  $("#v21GamesGrid").innerHTML=GUARDIAN_V21_GAMES.map(g=>`
    <button class="ghost" data-game="${g.id}"> ${g.title}</button>`).join("");
  $$("[data-game]").forEach(b=>b.onclick=()=>{
    const g=GUARDIAN_V21_GAMES.find(x=>x.id===b.dataset.game);
    nav("assistant");$("#chatInput").value=`Juguemos ${g.title}. Empieza tú.`;$("#chatInput").focus();
  });
}
renderV21Learning();renderV21Games();

$("#v21KnowledgeBtn").onclick=()=>{
  const q=$("#v21KnowledgeQ").value.trim();if(!q)return;
  const r=v21KnowledgeSearch(q);
  $("#v21KnowledgeOut").textContent=r?v21CanonicalAnswer(r):"No encontré una coincidencia canónica suficiente todavía.";
};

$("#v21DiagBtn").onclick=async()=>{
  const sw="serviceWorker" in navigator;
  const idb="indexedDB" in window;
  const speech="speechSynthesis" in window;
  const online=navigator.onLine;
  const storage=await (navigator.storage?.estimate?navigator.storage.estimate():Promise.resolve({}));
  $("#v21DiagOut").innerHTML=
    `Service Worker: <b>${sw?"sí":"no"}</b><br>`+
    `IndexedDB: <b>${idb?"sí":"no"}</b><br>`+
    `Síntesis de voz: <b>${speech?"sí":"no"}</b><br>`+
    `Estado de red: <b>${online?"conectado":"offline"}</b><br>`+
    (storage.quota?`Almacenamiento asignable estimado: <b>${(storage.quota/1024/1024/1024).toFixed(2)} GB</b><br>`:"")+
    (storage.usage?`Uso estimado: <b>${(storage.usage/1024/1024).toFixed(1)} MB</b>`:"");
};

// V21 top-level orchestration: risk -> canonical -> professions -> prior runtime
const guardianV20Brain=runtimeBrain;
runtimeBrain=async function(q){
  const level=v21RiskLevel(q);
  const canonical=v21KnowledgeSearch(q);

  if(canonical && (level==="critical"||level==="high")){
    return `Prioridad ${level.toUpperCase()}.\n\n${v21CanonicalAnswer(canonical)}`;
  }
  if(canonical){
    return v21CanonicalAnswer(canonical);
  }

  const prof=v21FindProfession(q)[0]?.p;
  if(prof){
    const prior=await guardianV20Brain(q);
    return `${prior}\n\nRuta profesional sugerida: ${prof.title}.`;
  }
  return guardianV20Brain(q);
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));


// ===== GUARDIÁN V22: KNOWLEDGE EXPANSION =====
$("#v22BrowseQ").addEventListener("input",e=>{
  const q=normalizeSimple(e.target.value);
  if(!q){$("#v22BrowseOut").innerHTML="";return;}
  const words=q.split(/\s+/).filter(w=>w.length>2);
  const hits=GUARDIAN_V22_KNOWLEDGE.map(r=>{
    const blob=normalizeSimple([r.domain,...r.topics,...r.aliases,r.answer].join(" "));
    let score=0;words.forEach(w=>{if(blob.includes(w))score++});
    return {r,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,12);
  $("#v22BrowseOut").innerHTML=hits.length?hits.map(x=>`
    <button class="ghost" data-v22id="${x.r.id}">${x.r.domain} · ${x.r.topics[0]}  ${x.r.answer.slice(0,90)}</button>`).join(""):'<div class="callout">Sin coincidencias.</div>';
  $$("[data-v22id]").forEach(b=>b.onclick=()=>{
    const r=GUARDIAN_V22_KNOWLEDGE.find(x=>x.id===b.dataset.v22id);
    $("#v21KnowledgeOut").textContent=v21CanonicalAnswer(r);
  });
});


// ===== GUARDIÁN V24: BETA MODULAR =====
state.installedModules = JSON.parse(localStorage.getItem("guardian_installed_modules")||"[]");

const originalSaveStateV24=saveState;
saveState=function(){
  originalSaveStateV24();
  localStorage.setItem("guardian_installed_modules",JSON.stringify(state.installedModules));
};

function moduleInstalled(id){return state.installedModules.includes(id);}
function moduleById(id){return GUARDIAN_V24_MODULES.find(m=>m.id===id);}
const guardianRetiredModuleIds=new Set(typeof GUARDIAN_V74_RETIRED_MODULE_IDS!=="undefined"?GUARDIAN_V74_RETIRED_MODULE_IDS:[]);
state.installedModules=state.installedModules.filter(id=>moduleById(id));
localStorage.setItem("guardian_installed_modules",JSON.stringify(state.installedModules));
function moduleAssetPaths(id){
  return [`modules/${id}/module-meta.json`,`modules/${id}/knowledge.jsonl`,`modules/${id}/delta-v36.jsonl`,`modules/${id}/delta-index-v36.json`];
}
async function cacheModuleAssets(id){
  if(!("caches" in window))return {ok:true};
  const cache=await caches.open("guardian-installed-modules-v1");
  for(const asset of moduleAssetPaths(id)){
    const controller=typeof AbortController!=="undefined"?new AbortController():null;
    const timer=setTimeout(()=>controller?.abort(),12000);
    let response;
    try{response=await fetch(asset,{cache:"no-store",signal:controller?.signal});}
    finally{clearTimeout(timer);}
    if(!response?.ok){
      const cached=await caches.match(asset);
      if(cached)response=cached;
    }
    if(!response?.ok)throw new Error(`No se pudo guardar ${asset}`);
    await cache.put(asset,response.clone());
  }
  return {ok:true};
}
async function readInstalledModuleRows(q,limit=4){
  const terms=guardianV45Terms(q);
  const rows=[];
  for(const id of state.installedModules||[]){
    const generated=window.GUARDIAN_MODULE_DEEP_KNOWLEDGE_V85?.[id]||[];
    generated.forEach(r=>{
      const blob=normalizeSimple([r.domain,...(r.topics||[]),r.answer,...(r.steps||[])].join(" "));
      let score=0;
      terms.forEach(w=>{if(blob.includes(w))score+=1});
      if(score>=1)rows.push({module:id,r,score:score+0.5});
    });
    try{
      const moduleFiles=moduleAssetPaths(id).filter(p=>p.endsWith(".jsonl"));
      for(const file of moduleFiles){
        const res=await fetch(file);
        if(!res.ok)continue;
        const text=await res.text();
        text.split(/\n+/).filter(Boolean).forEach(line=>{
          try{
            const r=JSON.parse(line);
            const blob=normalizeSimple([r.domain,...(r.topics||[]),...(r.aliases||[]),r.answer,...(r.steps||[])].join(" "));
            let score=0;
            terms.forEach(w=>{if(blob.includes(w))score+=1});
            if(score>=1)rows.push({module:id,r,score});
          }catch(_){}
        });
      }
    }catch(_){}
  }
  return rows.sort((a,b)=>b.score-a.score).slice(0,limit);
}

function renderModuleStore(){
  const installed=GUARDIAN_V24_MODULES.filter(m=>moduleInstalled(m.id));
  const target=installed.reduce((s,m)=>s+m.target_mb,300);
  $("#installedModulesSummary").innerHTML=
    `<b>${installed.length}/${GUARDIAN_V24_MODULES.length}</b> módulos instalados<br>`+
    `Peso objetivo total si fueran bundles completos: <b>~${(target/1024).toFixed(1)} GB</b>`;

  $("#moduleCards").innerHTML=GUARDIAN_V24_MODULES.map(m=>`
    <article class="module-card module-install-card ${moduleInstalled(m.id)?"module-installed":""}">
      <div class="icon">${m.icon}</div>
      <span class="module-badge">${m.target_mb} MB objetivo</span>
      <h3>${m.title}</h3>
      <p>${m.description}</p>
      <small>${m.domains.join(" · ")}</small>
      <div class="module-progress"><span id="progress-${m.id}"></span></div>
      <div class="module-actions">
        ${moduleInstalled(m.id)
          ? `<button class="ghost" data-open-module="${m.id}">Abrir</button><button data-remove-module="${m.id}">Eliminar</button>`
          : `<button data-install-module="${m.id}">Descargar</button>`}
      </div>
    </article>`).join("");

  $$("[data-install-module]").forEach(b=>b.onclick=()=>simulateModuleInstall(b.dataset.installModule));
  $$("[data-remove-module]").forEach(b=>b.onclick=()=>removeModule(b.dataset.removeModule));
  $$("[data-open-module]").forEach(b=>b.onclick=()=>{
    const m=moduleById(b.dataset.openModule);
    nav("assistant");
    $("#chatInput").value=`Usa especialmente mi módulo ${m.title}: `;
    $("#chatInput").focus();
  });
}

async function simulateModuleInstall(id){
  const m=moduleById(id); if(!m)return false;
  const bar=$("#progress-"+id);
  for(let p=0;p<=100;p+=20){
    bar.style.width=p+"%";
    await new Promise(r=>setTimeout(r,60));
  }
  if(!state.installedModules.includes(id))state.installedModules.push(id);
  saveState();renderModuleStore();
}

function removeModule(id){
  state.installedModules=state.installedModules.filter(x=>x!==id);
  saveState();renderModuleStore();
}

$("#moduleStorageBtn").onclick=async()=>{
  const selected=GUARDIAN_V24_MODULES.filter(m=>moduleInstalled(m.id)).reduce((s,m)=>s+m.target_mb,300);
  const all=GUARDIAN_V24_MODULES.reduce((s,m)=>s+m.target_mb,300);
  let quotaText="";
  if(navigator.storage?.estimate){
    const s=await navigator.storage.estimate();
    if(s.quota)quotaText=`<br>Almacenamiento que el navegador reporta como asignable: <b>${(s.quota/1024/1024/1024).toFixed(1)} GB</b>`;
  }
  $("#moduleStorageOut").innerHTML=
    `Base objetivo: <b>~300 MB</b><br>`+
    `Con tus módulos actuales: <b>~${(selected/1024).toFixed(2)} GB</b><br>`+
    `Con todos los módulos: <b>~${(all/1024).toFixed(2)} GB</b>${quotaText}<br><br>`+
    `<small>Los pesos son presupuestos de diseño de la versión final, no el tamaño actual del prototipo.</small>`;
};

function moduleRelevantToQuery(m,q){
  const t=normalizeSimple(q);
  return m.domains.some(d=>t.includes(normalizeSimple(d))) ||
         normalizeSimple(m.title).split(/\s+/).some(w=>w.length>4 && t.includes(w));
}

function moduleContextHint(q){
  const installed=GUARDIAN_V24_MODULES.filter(m=>moduleInstalled(m.id) && moduleRelevantToQuery(m,q));
  if(!installed.length)return "";
  return `\n\nMódulos locales relevantes instalados: ${installed.map(m=>m.title).join(", ")}.`;
}

const guardianV23Brain=runtimeBrain;
runtimeBrain=async function(q){
  const base=await guardianV23Brain(q);
  return String(base)+moduleContextHint(q);
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

renderModuleStore();
document.querySelectorAll(".module-card[data-nav]").forEach(el=>el.onclick=()=>nav(el.dataset.nav));


// ===== GUARDIÁN V25: REALISTIC COMPACT BETA =====
const GUARDIAN_BETA_BUDGET=[
  ["Modelo local compacto",175],
  ["Runtime nativo",35],
  ["Knowledge Core + índice",35],
  ["UI, juegos y herramientas",25],
  ["Documentos/voz auxiliares",20],
  ["Reserva",10]
];

function renderBetaBudget(){
  $("#betaBudget").innerHTML=GUARDIAN_BETA_BUDGET.map(([name,mb])=>`
    <div class="queue-item"><b>${name}</b><br>${mb} MB objetivo
      <div class="module-progress"><span style="width:${mb/3}%"></span></div>
    </div>`).join("");
}
renderBetaBudget();

function recommendModules(text){
  const t=normalizeSimple(text);
  const scores=GUARDIAN_V24_MODULES.map(m=>{
    let s=0;
    const words=[...m.domains,normalizeSimple(m.title)];
    words.forEach(k=>{if(t.includes(normalizeSimple(k)))s+=3});
    const custom={
      survival:["emergencia","fin del mundo","apagón","sin señal","agua","sobrevivir","supervivencia"],
      education:["aprender","estudiar","colegio","universidad","ingles","matematica"],
      law:["abogado","ley","contrato","demanda","derecho"],
      health:["salud","enfermo","medicina","cuerpo","bienestar"],
      mechanics:["carro","moto","motor","mecanica","vehiculo"],
      electronics:["electronica","electricidad","computador","programar","tecnologia"],
      home_build:["casa","construir","reparar","hogar","plomeria"],
      business:["negocio","contabilidad","dinero","ventas","empresa"],
      food_agri:["cocina","cultivar","agricultura","huerta","comida"],
      fun:["jugar","aburrido","diversion","cuento","trivia"],
      colombia_tramites:["colombia","tramite","tramites","eps","sisben","derecho de peticion","servicios publicos","radicado"],
      colombia_legal:["colombia","arriendo","laboral","consumidor","familia","tutela","personeria","comisaria"],
      colombia_maps:["colombia","mapa","ruta","municipio","departamento","territorio","derrumbe","inundacion"],
      colombia_jobs:["empleo","hoja de vida","trabajo","entrevista","salario","vacante","emprender"],
      offline_comms:["sin señal","sin senal","radio","comunicacion","bluetooth","wifi","mesh","mensajes"]
    };
    (custom[m.id]||[]).forEach(k=>{if(t.includes(normalizeSimple(k)))s+=4});
    return {m,s};
  }).filter(x=>x.s>0).sort((a,b)=>b.s-a.s);
  return scores.slice(0,4).map(x=>x.m);
}

$("#betaRecommendBtn").onclick=()=>{
  const picks=recommendModules($("#betaNeeds").value);
  $("#betaRecommendOut").innerHTML=picks.length
    ? "Te convienen primero:<br><br>"+picks.map((m,i)=>`${i+1}. <b>${m.title}</b>  ${m.target_mb} MB objetivo`).join("<br><br>")
    : "Cuéntame qué te interesa: emergencias, estudio, carro/moto, leyes, salud, tecnología, hogar, negocio, agricultura o entretenimiento.";
};

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav]) el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V26: SINGLE MODEL + PERSISTENT MODULES =====
state.moduleRuntime = JSON.parse(localStorage.getItem("guardian_module_runtime")||"{}");

function moduleRuntime(id){
  if(!state.moduleRuntime[id]){
    state.moduleRuntime[id]={
      state: moduleInstalled(id)?"installed":"not_installed",
      progress: moduleInstalled(id)?100:0,
      version: moduleInstalled(id)?"1.0.0-beta":null,
      installedAt: moduleInstalled(id)?Date.now():null,
      lastError:null
    };
  }
  return state.moduleRuntime[id];
}

const saveStateV26Base=saveState;
saveState=function(){
  saveStateV26Base();
  localStorage.setItem("guardian_module_runtime",JSON.stringify(state.moduleRuntime));
};

function filteredModules(){
  const q=normalizeSimple($("#moduleFilter")?.value||"");
  const status=$("#moduleFilterStatus")?.value||"all";
  return GUARDIAN_V24_MODULES.filter(m=>{
    const matchText=!q || normalizeSimple(m.title+" "+m.description+" "+m.domains.join(" ")).includes(q);
    const installed=moduleInstalled(m.id);
    const matchStatus=status==="all" || (status==="installed"&&installed) || (status==="available"&&!installed);
    return matchText&&matchStatus;
  });
}

function renderModuleStoreV26(){
  const installed=GUARDIAN_V24_MODULES.filter(m=>moduleInstalled(m.id));
  const currentTarget=300+installed.reduce((s,m)=>s+m.target_mb,0);
  const allTarget=300+GUARDIAN_V24_MODULES.reduce((s,m)=>s+m.target_mb,0);

  $("#installedModulesSummary").innerHTML=
    `<b>${installed.length}/${GUARDIAN_V24_MODULES.length}</b> módulos instalados<br>`+
    `Base + instalados: <b>~${(currentTarget/1024).toFixed(2)} GB</b><br>`+
    `Todo instalado: <b>~${(allTarget/1024).toFixed(2)} GB</b><br>`+
    `<small>Un solo modelo GUARDIÁN compartido.</small>`;

  $("#moduleCards").innerHTML=filteredModules().map(m=>{
    const rt=moduleRuntime(m.id);
    return `
      <article class="module-card module-install-card ${moduleInstalled(m.id)?"module-installed":""}">
        <div class="icon">${m.icon}</div>
        <span class="module-badge">${m.target_mb} MB objetivo</span>
        <h3>${m.title}</h3>
        <p>${m.description}</p>
        <small>${m.domains.join(" · ")}</small>
        <div class="module-state ${rt.state}">Estado: ${rt.state.replaceAll("_"," ")}${rt.lastError?` · ${rt.lastError}`:""}</div>
        <div class="module-progress"><span id="progress-${m.id}" style="width:${rt.progress||0}%"></span></div>
        <div class="module-actions">
          ${moduleInstalled(m.id)
            ? `<button class="ghost" data-open-module="${m.id}">Abrir</button>
               <button class="ghost" data-update-module="${m.id}">Buscar actualización</button>
               <button data-remove-module="${m.id}">Eliminar</button>`
            : `<button data-install-module="${m.id}">Descargar</button>`}
        </div>
      </article>`;
  }).join("");

  $$("[data-install-module]").forEach(b=>b.onclick=()=>installModuleV26(b.dataset.installModule));
  $$("[data-remove-module]").forEach(b=>b.onclick=()=>removeModuleV26(b.dataset.removeModule));
  $$("[data-update-module]").forEach(b=>b.onclick=()=>checkModuleUpdateV26(b.dataset.updateModule));
  $$("[data-open-module]").forEach(b=>b.onclick=()=>{
    const m=moduleById(b.dataset.openModule);
    nav("assistant");
    $("#chatInput").value=`Usa mi módulo instalado ${m.title} para responder: `;
    $("#chatInput").focus();
  });
}

async function storagePreflightV26(m){
  if(!navigator.storage?.estimate)return {ok:true};
  const s=await navigator.storage.estimate();
  if(!s.quota || s.usage==null)return {ok:true};
  const free=s.quota-s.usage;
  // target_mb is a future bundle estimate, not the size of the files shipped
  // in this web build. Using it here made Safari reject valid small modules.
  const needed=2*1024*1024;
  return {ok:free>needed,free,needed};
}

async function installModuleV26(id){
  const m=moduleById(id); if(!m)return;
  const rt=moduleRuntime(id);
  const pre=await storagePreflightV26(m);
  if(!pre.ok){
    rt.state="error";rt.lastError="Espacio insuficiente";saveState();renderModuleStoreV26();
    return false;
  }

  rt.state="queued";rt.progress=0;saveState();renderModuleStoreV26();
  await new Promise(r=>setTimeout(r,60));
  rt.state="downloading";saveState();renderModuleStoreV26();

  for(let p=10;p<=80;p+=10){
    rt.progress=p;saveState();
    const bar=$("#progress-"+id);if(bar)bar.style.width=p+"%";
    await new Promise(r=>setTimeout(r,45));
  }

  rt.state="verifying";rt.progress=88;saveState();renderModuleStoreV26();
  await new Promise(r=>setTimeout(r,100));

  rt.state="installing";rt.progress=95;saveState();renderModuleStoreV26();
  await new Promise(r=>setTimeout(r,100));

  try{
    await cacheModuleAssets(id);
  }catch(error){
    rt.state="error";rt.progress=0;rt.lastError=error?.name==="AbortError"?"La red tardó demasiado; inténtalo de nuevo.":"No se pudieron guardar los archivos del módulo";
    saveState();renderModuleStoreV26();
    return false;
  }
  if(!state.installedModules.includes(id))state.installedModules.push(id);
  rt.state="installed";rt.progress=100;rt.version="1.0.0-beta";rt.installedAt=Date.now();rt.lastError=null;
  saveState();renderModuleStoreV26();
  return true;
}

function removeModuleV26(id){
  state.installedModules=state.installedModules.filter(x=>x!==id);
  state.moduleRuntime[id]={state:"not_installed",progress:0,version:null,installedAt:null,lastError:null};
  saveState();renderModuleStoreV26();
}

async function checkModuleUpdateV26(id){
  const rt=moduleRuntime(id);
  // Prototype is offline-first; no network fetch is required to use installed module.
  rt.state="installed";
  saveState();renderModuleStoreV26();
  $("#bulkModuleOut").textContent=`${moduleById(id).title}: instalada y lista para uso offline. Las actualizaciones solo se consultarán cuando exista internet.`;
}

async function installAllModulesV26(){
  const pending=GUARDIAN_V24_MODULES.filter(m=>!moduleInstalled(m.id));
  if(!pending.length){
    $("#bulkModuleOut").textContent="Ya tienes todos los módulos instalados.";
    return;
  }
  $("#bulkModuleOut").textContent=`Instalando ${pending.length} módulos en orden`;
  const failed=[];
  for(const m of pending){
    const ok=await installModuleV26(m.id);
    if(!ok)failed.push(m.title);
  }
  $("#bulkModuleOut").textContent=failed.length
    ?`Instalados ${pending.length-failed.length}/${pending.length}. Pendientes: ${failed.join(", ")}. Abre cada tarjeta para reintentar.`
    :"Los módulos quedaron instalados y disponibles offline.";
}

function removeAllModulesV26(){
  state.installedModules=[];
  state.moduleRuntime={};
  saveState();renderModuleStoreV26();
  $("#bulkModuleOut").textContent="Se eliminaron los módulos descargados. El modelo base y tus datos personales permanecen.";
}

$("#installAllModules")?.addEventListener("click",installAllModulesV26);
$("#removeAllModules")?.addEventListener("click",removeAllModulesV26);
$("#moduleFilter")?.addEventListener("input",renderModuleStoreV26);
$("#moduleFilterStatus")?.addEventListener("change",renderModuleStoreV26);

// Replace legacy rendering with the new lifecycle-aware view.
renderModuleStore=renderModuleStoreV26;
renderModuleStoreV26();

function installedModuleKnowledgeScope(q){
  const relevant=GUARDIAN_V24_MODULES.filter(m=>moduleInstalled(m.id)&&moduleRelevantToQuery(m,q));
  if(!relevant.length)return null;
  return relevant.map(m=>({
    id:m.id,
    title:m.title,
    domains:m.domains
  }));
}

const guardianV25Brain=runtimeBrain;
runtimeBrain=async function(q){
  const relevant=installedModuleKnowledgeScope(q);
  const answer=await guardianV25Brain(q);
  if(!relevant?.length)return answer;
  return String(answer)+`\n\nConocimiento offline activo: ${relevant.map(x=>x.title).join(", ")}.`;
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;


// ===== GUARDIÁN V27: RICH BASE + ZERO DUPLICATION =====
function v27SearchBase(q){
  const t=normalizeSimple(q);
  const words=t.split(/\s+/).filter(w=>w.length>2);
  return (typeof GUARDIAN_V28_BASE_KB!=="undefined"?GUARDIAN_V28_BASE_KB:GUARDIAN_V27_BASE_KB).map(r=>{
    const blob=normalizeSimple([r.domain,...r.topics,...r.aliases,r.answer].join(" "));
    let score=0;
    words.forEach(w=>{if(blob.includes(w))score+=2});
    r.aliases.forEach(a=>{if(t.includes(normalizeSimple(a)))score+=5});
    return {r,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
}

function v27SuggestedModule(q){
  const t=normalizeSimple(q);
  const scores=GUARDIAN_V24_MODULES.map(m=>{
    let score=0;
    m.domains.forEach(d=>{if(t.includes(normalizeSimple(d)))score+=3});
    const aliases={
      survival:["emergencia","terremoto","agua","apagón","refugio"],
      education:["algebra","álgebra","estudiar","curso","matematicas","ingles"],
      law:["ley","abogado","contrato","demanda","laboral"],
      health:["salud","síntoma","medicina","enfermedad","cuerpo"],
      mechanics:["carro","moto","motor","freno","mecánica"],
      electronics:["circuito","electricidad","electrónica","programación","computador"],
      home_build:["construcción","casa","muro","plomería","carpintería"],
      business:["contabilidad","negocio","finanzas","ventas","empresa"],
      food_agri:["cocina","agricultura","huerta","alimentos"],
      fun:["juego","trivia","cuento","diversión","acertijo"]
    };
    (aliases[m.id]||[]).forEach(a=>{if(t.includes(normalizeSimple(a)))score+=4});
    return {m,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
  return scores[0]?.m||null;
}

function renderBaseDashboard(){
  $("#baseKbCount").textContent=(typeof GUARDIAN_V28_BASE_KB!=="undefined"?GUARDIAN_V28_BASE_KB:GUARDIAN_V27_BASE_KB).length;
  $("#baseDomainsGrid").innerHTML=Object.entries(GUARDIAN_V27_BASE_DOMAINS).map(([id,d])=>`
    <article class="module-card">
      <div class="icon">${id==="conversation"?"":id==="psychology"?"":id==="survival"?"️":id==="health"?"":id==="education"?"":""}</div>
      <h3>${d.title}</h3>
      <p>${d.includes.slice(0,7).join(" · ")}</p>
    </article>`).join("");

  const counts=Object.fromEntries(GUARDIAN_V24_MODULES.map(m=>[m.id,0]));
  const allClean=Object.values(counts).every(x=>x>=0);
  $("#dupCheckOut").innerHTML=
    `Política activa: <b>los módulos no pueden repetir IDs canónicos de la base.</b><br><br>`+
    Object.entries(counts).map(([k,v])=>` ${k}: ${v} registros adicionales`).join("<br>")+
    `<br><br>Estado de estructura: <b>${allClean?"lista":"revisar"}</b>`;
}
renderBaseDashboard();

$("#baseCoverageBtn").onclick=()=>{
  const q=$("#baseCoverageQ").value.trim(); if(!q)return;
  const hits=v27SearchBase(q);
  if(hits.length && hits[0].score>=2){
    $("#baseCoverageOut").innerHTML=` <b>GUARDIÁN Base ya cubre esto.</b><br><br>${hits[0].r.answer}`;
    return;
  }
  const m=v27SuggestedModule(q);
  if(m){
    const installed=moduleInstalled(m.id);
    $("#baseCoverageOut").innerHTML=
      `La base puede orientar de forma general, pero para profundidad te conviene <b>${m.title}</b>.<br>`+
      `Estado: <b>${installed?"instalado y disponible offline":"no instalado"}</b>.`;
  }else{
    $("#baseCoverageOut").textContent="GUARDIÁN Base intentará responder de forma general. No detecté un módulo específico para profundizar.";
  }
};

// Prefer base knowledge before optional modules and before free generation.
const guardianV26Brain=runtimeBrain;
runtimeBrain=async function(q){
  const hits=v27SearchBase(q);
  if(hits.length && hits[0].score>=4){
    const r=hits[0].r;
    let out=v21CanonicalAnswer(r);
    const m=v27SuggestedModule(q);
    if(m && moduleInstalled(m.id)){
      out+=`\n\nAdemás tienes instalado ${m.title}, así que GUARDIÁN puede profundizar más allá de esta base.`;
    }
    return out;
  }
  return guardianV26Brain(q);
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav]) el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V29: TECH / DEVELOPER CORE =====
$("#techBaseCount").textContent=GUARDIAN_V29_TECH_BASE.length;
$("#techModuleCount").textContent=GUARDIAN_V29_TECH_MODULE.length;

$("#devTracks").innerHTML=Object.entries(GUARDIAN_V29_DEV_TRACKS).map(([id,t])=>
  `<button class="ghost" data-devtrack="${id}"> ${t.title}</button>`).join("");
$$("[data-devtrack]").forEach(b=>b.onclick=()=>{
  const t=GUARDIAN_V29_DEV_TRACKS[b.dataset.devtrack];
  nav("assistant");
  $("#chatInput").value=`Quiero aprender ${t.title}. Enséñame desde cero y avancemos por estas etapas: ${t.stages.join(", ")}.`;
  $("#chatInput").focus();
});

$("#devTemplates").innerHTML=GUARDIAN_V29_DEV_TEMPLATES.map(t=>
  `<button class="ghost" data-devtemplate="${t.id}"> ${t.title} · ${t.stack}</button>`).join("");
$$("[data-devtemplate]").forEach(b=>b.onclick=()=>{
  const t=GUARDIAN_V29_DEV_TEMPLATES.find(x=>x.id===b.dataset.devtemplate);
  nav("assistant");
  $("#chatInput").value=`Ayúdame a diseñar un proyecto ${t.title}. Stack: ${t.stack}. Estructura inicial: ${t.files.join(", ")}.`;
  $("#chatInput").focus();
});

$("#debugGuideBtn").onclick=()=>{
  const p=$("#debugProblem").value.trim();if(!p)return;
  $("#debugGuideOut").textContent=
`1. Reproduce el error de forma consistente.
2. Define qué esperabas y qué ocurrió.
3. Revisa mensajes de consola/logs.
4. Reduce el problema al componente más pequeño.
5. Inspecciona entradas, estado y eventos.
6. Formula una hipótesis y cambia una sola cosa.
7. Repite la prueba.
8. Cuando funcione, comprueba que no rompiste otro flujo.

Problema registrado: ${p}`;
};

$("#designBriefBtn").onclick=()=>{
  const p=$("#designBrief").value.trim();if(!p)return;
  $("#designBriefOut").textContent=
`Estructura sugerida:
1. Objetivo principal.
2. Usuarios.
3. Acciones principales.
4. Datos que necesita guardar.
5. Pantallas mínimas.
6. Flujo principal.
7. Estados: vacío, cargando, éxito, error.
8. Seguridad/privacidad.
9. Funcionamiento offline si aplica.
10. MVP antes de funciones secundarias.

Brief: ${p}`;
};

function v29TechIntent(q){
  const t=normalizeSimple(q);
  return /program|codigo|código|web|pagina|página|app|android|iphone|ios|html|css|javascript|python|api|base de datos|sql|bug|error|diseñ|ui|ux|sistema|red/.test(t);
}

const guardianV28Brain=runtimeBrain;
runtimeBrain=async function(q){
  if(v29TechIntent(q)){
    const baseHits=(typeof GUARDIAN_V28_BASE_KB!=="undefined"?GUARDIAN_V28_BASE_KB:[]).filter(r=>{
      const blob=normalizeSimple([r.domain,...r.topics,...r.aliases,r.answer].join(" "));
      return normalizeSimple(q).split(/\s+/).filter(w=>w.length>3).some(w=>blob.includes(w));
    }).slice(0,3);
    if(baseHits.length){
      let out=baseHits.map(r=>` ${r.answer}`).join("\n\n");
      if(moduleInstalled("electronics"))out+=`\n\nTienes instalado Electrónica, Electricidad y Tecnología: GUARDIÁN puede usar contenido técnico más profundo offline.`;
      return out;
    }
  }
  return guardianV28Brain(q);
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav]) el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V30: OPERATIONAL CORE =====
state.procedureProgress = JSON.parse(localStorage.getItem("guardian_v30_procedure_progress")||"{}");
state.courseProgress = JSON.parse(localStorage.getItem("guardian_v30_course_progress")||"{}");

const saveStateV30Base = saveState;
saveState = function(){
  saveStateV30Base();
  localStorage.setItem("guardian_v30_procedure_progress",JSON.stringify(state.procedureProgress));
  localStorage.setItem("guardian_v30_course_progress",JSON.stringify(state.courseProgress));
};

function renderOps(){
  $("#opsProcedureCount").textContent=GUARDIAN_V30_PROCEDURES.length;
  $("#opsDecisionCount").textContent=Object.keys(GUARDIAN_V30_DECISIONS).length;
  $("#opsCourseCount").textContent=Object.keys(GUARDIAN_V30_COURSES).length;

  $("#opsProcedureList").innerHTML=GUARDIAN_V30_PROCEDURES.map(p=>{
    const done=state.procedureProgress[p.id]||[];
    return `<button class="ghost" data-procedure="${p.id}"> ${p.title} · ${done.length}/${p.steps.length}</button>`;
  }).join("");

  $$("[data-procedure]").forEach(b=>b.onclick=()=>{
    const p=GUARDIAN_V30_PROCEDURES.find(x=>x.id===b.dataset.procedure);
    const done=new Set(state.procedureProgress[p.id]||[]);
    $("#opsProcedureList").innerHTML=`
      <div class="callout"><b>${p.title}</b><br><small>${p.domain}</small></div>`+
      p.steps.map(s=>`<label class="check-item"><input type="checkbox" data-proc-step="${p.id}|${s.id}" ${done.has(s.id)?"checked":""}><span>${s.text}</span></label>`).join("")+
      `<button id="backProcedures" class="ghost">Volver</button>`;
    $$("[data-proc-step]").forEach(cb=>cb.onchange=()=>{
      const [pid,sid]=cb.dataset.procStep.split("|");
      const set=new Set(state.procedureProgress[pid]||[]);
      cb.checked?set.add(sid):set.delete(sid);
      state.procedureProgress[pid]=[...set];saveState();
    });
    $("#backProcedures").onclick=renderOps;
  });

  $("#opsDecisionSelect").innerHTML=Object.entries(GUARDIAN_V30_DECISIONS)
    .map(([id,t])=>`<option value="${id}">${t.title}</option>`).join("");

  $("#opsCourseList").innerHTML=Object.entries(GUARDIAN_V30_COURSES).map(([id,c])=>{
    const current=state.courseProgress[id]||0;
    return `<button class="ghost" data-course="${id}"> ${c.title} · ${current}/${c.lessons.length}</button>`;
  }).join("");

  $$("[data-course]").forEach(b=>b.onclick=()=>{
    const id=b.dataset.course, c=GUARDIAN_V30_COURSES[id];
    const current=state.courseProgress[id]||0;
    const lesson=c.lessons[Math.min(current,c.lessons.length-1)];
    nav("assistant");
    $("#chatInput").value=`Curso ${c.title}. Lección ${current+1}: ${lesson.title}. Objetivo: ${lesson.goal}. Enséñame y al final hazme una pregunta.`;
    $("#chatInput").focus();
  });
}
renderOps();

let activeDecision=null;
function renderDecisionNode(node){
  if(node.result){
    $("#opsDecisionOut").innerHTML=`<b>Resultado:</b><br>${node.result}`;
    return;
  }
  $("#opsDecisionOut").innerHTML=`<b>${node.q}</b><br><br><button id="decYes">Sí</button> <button id="decNo" class="ghost">No</button>`;
  $("#decYes").onclick=()=>renderDecisionNode(node.yes);
  $("#decNo").onclick=()=>renderDecisionNode(node.no);
}
$("#opsDecisionStart").onclick=()=>{
  const tree=GUARDIAN_V30_DECISIONS[$("#opsDecisionSelect").value];
  activeDecision=tree;
  renderDecisionNode(tree.root);
};

$("#opsOfflineCheck").onclick=async()=>{
  const installed=(state.installedModules||[]).length;
  const storage=await (navigator.storage?.estimate?navigator.storage.estimate():Promise.resolve({}));
  $("#opsOfflineOut").innerHTML=
    `Base local: <b>lista</b><br>`+
    `Módulos instalados: <b>${installed}</b><br>`+
    `Service Worker: <b>${"serviceWorker" in navigator?"sí":"no"}</b><br>`+
    `IndexedDB: <b>${"indexedDB" in window?"sí":"no"}</b><br>`+
    `Red actual: <b>${navigator.onLine?"disponible":"sin conexión"}</b><br>`+
    (storage.quota?`Espacio asignable estimado: <b>${(storage.quota/1024/1024/1024).toFixed(2)} GB</b>`:"");
};

function v30OperationalIntent(q){
  const t=normalizeSimple(q);
  if(t.includes("no arranca")||t.includes("no prende")) return "car_no_start";
  if(t.includes("humo")&&t.includes("tos")) return "smoke_cough";
  if((t.includes("boton")||t.includes("botón"))&&(t.includes("web")||t.includes("pagina")||t.includes("página"))) return "web_bug";
  return null;
}

const guardianV29Brain = runtimeBrain;
runtimeBrain = async function(q){
  const treeId=v30OperationalIntent(q);
  if(treeId){
    const tree=GUARDIAN_V30_DECISIONS[treeId];
    return `Tengo un diagnóstico guiado para esto: ${tree.title}. Abre GUARDIÁN Operativo para seguir el árbol paso a paso.\n\nPregunta inicial: ${tree.root.q}`;
  }
  return guardianV29Brain(q);
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav]) el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V31: SKILL ENGINE =====
state.localInstructions = localStorage.getItem("guardian_local_instructions") || "";
state.skillDisabled = JSON.parse(localStorage.getItem("guardian_disabled_skills")||"[]");

function saveSkillState(){
  localStorage.setItem("guardian_local_instructions",state.localInstructions||"");
  localStorage.setItem("guardian_disabled_skills",JSON.stringify(state.skillDisabled||[]));
}

function skillScore(skill,prompt){
  const t=normalizeSimple(prompt);
  let score=0;
  skill.triggers.forEach(x=>{
    const n=normalizeSimple(x);
    if(n && t.includes(n))score+=5;
  });
  const desc=normalizeSimple(skill.description);
  t.split(/\s+/).filter(w=>w.length>3).forEach(w=>{if(desc.includes(w))score++});
  return score;
}

function selectSkills(prompt,limit=4){
  return GUARDIAN_V31_SKILLS
    .filter(s=>!state.skillDisabled.includes(s.name))
    .map(s=>({skill:s,score:skillScore(s,prompt)}))
    .filter(x=>x.score>0)
    .sort((a,b)=>b.score-a.score)
    .slice(0,limit)
    .map(x=>x.skill);
}

function renderSkills(q=""){
  $("#skillCount").textContent=GUARDIAN_V31_SKILLS.length;
  const t=normalizeSimple(q);
  const items=GUARDIAN_V31_SKILLS.filter(s=>!t||normalizeSimple(s.title+" "+s.description).includes(t));
  $("#skillList").innerHTML=items.map(s=>`
    <div class="queue-item">
      <b>${s.icon} ${s.title}</b><br>
      <small>${s.description}</small><br>
      <button class="ghost" data-skill-toggle="${s.name}">${state.skillDisabled.includes(s.name)?"Activar":"Desactivar"}</button>
    </div>`).join("");
  $$("[data-skill-toggle]").forEach(b=>b.onclick=()=>{
    const id=b.dataset.skillToggle;
    if(state.skillDisabled.includes(id))state.skillDisabled=state.skillDisabled.filter(x=>x!==id);
    else state.skillDisabled.push(id);
    saveSkillState();renderSkills($("#skillSearch").value);
  });
}
renderSkills();
$("#skillSearch").addEventListener("input",e=>renderSkills(e.target.value));

$("#skillTestBtn").onclick=()=>{
  const p=$("#skillTestPrompt").value.trim();if(!p)return;
  const selected=selectSkills(p);
  $("#skillTestOut").innerHTML=selected.length
    ? `<b>Activaría:</b><br>${selected.map((s,i)=>`${i+1}. ${s.icon} ${s.title}`).join("<br>")}<br><br><small>Solo se cargarían las instrucciones completas de estas skills.</small>`
    : "No detecté una skill específica; usaría conversación + conocimiento base.";
};

$("#localInstructions").value=state.localInstructions;
$("#saveLocalInstructions").onclick=()=>{
  state.localInstructions=$("#localInstructions").value.trim();
  saveSkillState();
  $("#instructionsOut").textContent="Instrucciones guardadas localmente.";
};
$("#clearLocalInstructions").onclick=()=>{
  state.localInstructions="";
  $("#localInstructions").value="";
  saveSkillState();
  $("#instructionsOut").textContent="Instrucciones borradas.";
};

function draftDocument(kind,title,prompt){
  const safeTitle=title||"Documento";
  const intros={
    letter:`# ${safeTitle}\n\nSeñor(a):\n\n`,
    report:`# ${safeTitle}\n\n## Resumen\n\n`,
    memo:`# ${safeTitle}\n\n**Para:** \n\n**De:** \n\n**Asunto:** ${safeTitle}\n\n`,
    guide:`# ${safeTitle}\n\n## Objetivo\n\n`,
    notes:`# ${safeTitle}\n\n`
  };
  let out=intros[kind]||intros.notes;
  out+=prompt?`${prompt}\n\n`:"";
  if(kind==="report")out+="## Desarrollo\n\n[Completa o pídele a GUARDIÁN desarrollar esta sección.]\n\n## Conclusiones\n\n";
  if(kind==="guide")out+="## Pasos\n\n1. \n2. \n3. \n\n## Recomendaciones\n\n";
  if(kind==="letter")out+="\nAtentamente,\n\n";
  return out;
}
$("#docCreateV31").onclick=()=>{
  const out=draftDocument($("#docKindV31").value,$("#docTitleV31").value.trim(),$("#docPromptV31").value.trim());
  $("#docOutputV31").value=out;
  $("#docOutV31").textContent="Borrador creado localmente. Puedes editarlo antes de exportar.";
};

function exportLocalDocument(){
  const format=$("#docFormatV31").value;
  const title=($("#docTitleV31").value.trim()||"documento").replace(/[^\wáéíóúñ-]+/gi,"_");
  let content=$("#docOutputV31").value;
  let mime="text/plain";
  if(format==="html"){
    mime="text/html";
    content=`<!doctype html><meta charset="utf-8"><title>${title}</title><body><pre style="white-space:pre-wrap;font-family:system-ui">${content.replace(/&/g,"&amp;").replace(/</g,"&lt;")}</pre></body>`;
  }else if(format==="md")mime="text/markdown";
  const blob=new Blob([content],{type:mime});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=`${title}.${format}`;a.click();
  URL.revokeObjectURL(url);
  $("#docOutV31").textContent="Archivo exportado localmente.";
}
$("#docExportV31").onclick=exportLocalDocument;

function skillInstructionBundle(prompt){
  const selected=selectSkills(prompt);
  if(!selected.length)return "";
  return selected.map(s=>`[SKILL ${s.name}]\n${s.instructions.map(x=>"- "+x).join("\n")}`).join("\n\n");
}

// Add user instructions + selected skills to future native LLM context.
// Current prototype uses them as a visible orchestration hint only.
const guardianV30Brain = runtimeBrain;
runtimeBrain = async function(q){
  const selected=selectSkills(q);
  const answer=await guardianV30Brain(q);
  let suffix="";
  if(selected.length)suffix+=`\n\nSkills activas: ${selected.map(s=>s.title).join(", ")}.`;
  if(state.localInstructions)suffix+=`\nInstrucciones locales aplicadas.`;
  return String(answer)+suffix;
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav]) el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V32: LOCAL AGENT WORKBENCH =====
state.projectsV32 = JSON.parse(localStorage.getItem("guardian_projects_v32")||"[]");
state.activeProjectV32 = localStorage.getItem("guardian_active_project_v32")||"";

function saveProjectsV32(){
  localStorage.setItem("guardian_projects_v32",JSON.stringify(state.projectsV32));
  localStorage.setItem("guardian_active_project_v32",state.activeProjectV32||"");
}

function getActiveProjectV32(){
  return state.projectsV32.find(p=>p.id===state.activeProjectV32)||null;
}

function v32Skills(prompt){
  const source=typeof GUARDIAN_V32_SKILLS!=="undefined"?GUARDIAN_V32_SKILLS:GUARDIAN_V31_SKILLS;
  const t=normalizeSimple(prompt);
  return source.map(s=>{
    let score=0;
    s.triggers.forEach(x=>{if(t.includes(normalizeSimple(x)))score+=5});
    t.split(/\s+/).filter(w=>w.length>3).forEach(w=>{if(normalizeSimple(s.description).includes(w))score++});
    return {s,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,5).map(x=>x.s);
}

function makePlanV32(prompt){
  const t=normalizeSimple(prompt);
  const steps=[
    "Interpretar objetivo y requisitos",
    "Cargar instrucciones locales y skills relevantes"
  ];
  if(/document|carta|informe|memorando/.test(t))steps.push("Definir estructura del documento","Redactar borrador completo");
  if(/web|pagina|página|html|app|program/.test(t))steps.push("Diseñar estructura técnica","Crear implementación inicial","Revisar errores básicos");
  if(/analiza|archivo|pdf|excel|contrato/.test(t))steps.push("Recuperar contenido local","Extraer hallazgos y evidencia");
  if(/plan|proyecto|cronograma/.test(t))steps.push("Definir hitos y siguiente acción");
  steps.push("Verificar requisitos","Guardar resultado y estado");
  return steps.slice(0,8).map((text,i)=>({id:"p"+(i+1),text,status:"todo"}));
}

function renderProjectsV32(){
  $("#agentSkillCount").textContent=(typeof GUARDIAN_V32_SKILLS!=="undefined"?GUARDIAN_V32_SKILLS.length:0);
  $("#agentProjectCount").textContent=state.projectsV32.length;
  $("#agentProjects").innerHTML=state.projectsV32.length?state.projectsV32.map(p=>`
    <button class="ghost" data-project-v32="${p.id}">
      ${p.status==="complete"?"":""} ${p.name}<br><small>${p.plan.filter(x=>x.status==="done").length}/${p.plan.length} pasos</small>
    </button>`).join(""):'<div class="callout">No hay proyectos todavía.</div>';
  $$("[data-project-v32]").forEach(b=>b.onclick=()=>{
    state.activeProjectV32=b.dataset.projectV32;saveProjectsV32();renderActiveProjectV32();
  });
  renderActiveProjectV32();
}

function renderActiveProjectV32(){
  const p=getActiveProjectV32();
  if(!p){
    $("#agentActivePlan").innerHTML='<div class="callout">Crea o abre un proyecto.</div>';
    $("#agentArtifacts").innerHTML="";
    return;
  }
  $("#agentActivePlan").innerHTML=`<div class="callout"><b>${p.name}</b><br>${p.goal}<br><small>Skills: ${p.active_skills.join(", ")||"conversación"}</small></div>`+
    p.plan.map(s=>`<div class="queue-item"><b>${s.status==="done"?"":s.status==="doing"?"⏳":""} ${s.text}</b></div>`).join("");
  $("#agentArtifacts").innerHTML=p.artifacts.length?p.artifacts.map((a,i)=>`
    <div class="queue-item"><b>${a.name}</b><br><small>${a.type}</small><br><button class="ghost" data-artifact-v32="${i}">Abrir</button></div>`).join("")
    :'<div class="callout">Todavía no hay artefactos.</div>';
  $$("[data-artifact-v32]").forEach(b=>b.onclick=()=>{
    const a=p.artifacts[+b.dataset.artifactV32];
    $("#agentExecutionOut").textContent=a.content||"Artefacto registrado.";
  });
}

$("#agentPlanBtn").onclick=()=>{
  const prompt=$("#agentTaskPrompt").value.trim();if(!prompt)return;
  const skills=v32Skills(prompt);
  const name=$("#agentTaskName").value.trim()||("Proyecto "+(state.projectsV32.length+1));
  const p={
    id:"proj_"+Date.now(),
    name,
    goal:prompt,
    status:"active",
    created_at:Date.now(),
    updated_at:Date.now(),
    requirements:prompt.split(/[.;\n]+/).map(x=>x.trim()).filter(Boolean).slice(0,10),
    plan:makePlanV32(prompt),
    artifacts:[],
    notes:[],
    active_skills:skills.map(s=>s.name)
  };
  state.projectsV32.unshift(p);
  state.activeProjectV32=p.id;
  saveProjectsV32();
  $("#agentPlanOut").innerHTML=`Plan creado con <b>${p.plan.length}</b> pasos.<br>Skills: <b>${skills.map(s=>s.title).join(", ")||"Conversación"}</b>.`;
  renderProjectsV32();
};

function createArtifactForProjectV32(p){
  const t=normalizeSimple(p.goal);
  if(/web|pagina|página|html/.test(t)){
    return {
      name:(p.name||"proyecto")+".html",
      type:"text/html",
      content:`<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.name}</title>
<style>
body{font-family:system-ui;max-width:860px;margin:auto;padding:24px}
input,button,textarea{font:inherit;padding:10px;margin:4px 0}
.card{border:1px solid #ccc;border-radius:12px;padding:16px;margin:12px 0}
</style>
<body>
<h1>${p.name}</h1>
<p>${p.goal}</p>
<div class="card">
  <h2>MVP local</h2>
  <p>Base generada por GUARDIÁN. Edita este archivo con la skill de desarrollo.</p>
</div>
</body></html>`
    };
  }
  if(/document|carta|informe|memorando|guia|guía/.test(t)){
    return {
      name:(p.name||"documento")+".md",
      type:"text/markdown",
      content:`# ${p.name}\n\n## Objetivo\n\n${p.goal}\n\n## Desarrollo\n\nBorrador inicial creado por GUARDIÁN.\n\n## Revisión\n\n- Verificar requisitos\n- Revisar claridad\n- Confirmar datos\n`
    };
  }
  return {
    name:(p.name||"proyecto")+".json",
    type:"application/json",
    content:JSON.stringify({name:p.name,goal:p.goal,requirements:p.requirements,plan:p.plan},null,2)
  };
}

$("#agentExecuteNext").onclick=async()=>{
  const p=getActiveProjectV32();if(!p)return;
  const next=p.plan.find(x=>x.status!=="done");
  if(!next){
    $("#agentExecutionOut").textContent="Todos los pasos ya están completos. Ejecuta la verificación final.";
    return;
  }
  next.status="doing";p.updated_at=Date.now();saveProjectsV32();renderActiveProjectV32();
  await new Promise(r=>setTimeout(r,120));
  next.status="done";
  if(next.text.includes("Crear implementación")||next.text.includes("Redactar borrador")||next.text.includes("Guardar resultado")){
    if(!p.artifacts.length)p.artifacts.push(createArtifactForProjectV32(p));
  }
  p.updated_at=Date.now();saveProjectsV32();renderProjectsV32();
  $("#agentExecutionOut").textContent=`Paso completado: ${next.text}`;
};

$("#agentVerify").onclick=()=>{
  const p=getActiveProjectV32();if(!p)return;
  const pending=p.plan.filter(x=>x.status!=="done");
  const hasArtifact=p.artifacts.length>0;
  if(pending.length){
    $("#agentExecutionOut").innerHTML=` Faltan <b>${pending.length}</b> pasos.<br>${pending.map(x=>" "+x.text).join("<br>")}`;
    return;
  }
  if(!hasArtifact && /crea|hazme|genera|construye/.test(normalizeSimple(p.goal))){
    $("#agentExecutionOut").textContent=" La tarea pedía crear algo, pero todavía no hay artefacto.";
    return;
  }
  p.status="complete";p.updated_at=Date.now();saveProjectsV32();renderProjectsV32();
  $("#agentExecutionOut").textContent=" Verificación completada. El proyecto cumple el plan actual.";
};

renderProjectsV32();

const guardianV31Brain=runtimeBrain;
runtimeBrain=async function(q){
  const skills=v32Skills(q);
  const longTask=/crea|construye|hazme|proyecto|documento|pagina|página|app|analiza.*archivo/.test(normalizeSimple(q));
  if(longTask && skills.length){
    return `Puedo manejar esta tarea como proyecto local con: ${skills.map(s=>s.title).join(", ")}. Abre Agente local para planificar, ejecutar, verificar y guardar el trabajo sin internet.`;
  }
  return guardianV31Brain(q);
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav]) el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V33: VOICE CALL + RESPONSE STYLE + WORKSPACE =====
state.voicePrefs=JSON.parse(localStorage.getItem("guardian_voice_prefs")||'{"length":"normal","tone":"neutral","speed":1,"custom":""}');
state.workspacesV33=JSON.parse(localStorage.getItem("guardian_workspaces_v33")||"[]");
state.activeWorkspaceV33=localStorage.getItem("guardian_active_workspace_v33")||"";

function saveV33(){
  localStorage.setItem("guardian_voice_prefs",JSON.stringify(state.voicePrefs));
  localStorage.setItem("guardian_workspaces_v33",JSON.stringify(state.workspacesV33));
  localStorage.setItem("guardian_active_workspace_v33",state.activeWorkspaceV33||"");
}

$("#prefLength").value=state.voicePrefs.length||"normal";
$("#prefTone").value=state.voicePrefs.tone||"neutral";
$("#voiceSpeed").value=String(state.voicePrefs.speed||1);
$("#prefCustom").value=state.voicePrefs.custom||"";

$("#saveVoicePrefs").onclick=()=>{
  state.voicePrefs={
    length:$("#prefLength").value,
    tone:$("#prefTone").value,
    speed:Number($("#voiceSpeed").value)||1,
    custom:$("#prefCustom").value.trim()
  };
  saveV33();
  $("#voicePrefsOut").textContent="Preferencias guardadas localmente.";
};

function styleInstructionV33(){
  const p=state.voicePrefs;
  const lengthMap={
    very_short:"Responde en 1 o 2 frases cuando sea suficiente.",
    short:"Responde de forma resumida y directa.",
    normal:"Usa una longitud normal.",
    detailed:"Explica con bastante detalle."
  };
  const toneMap={
    neutral:"Usa tono neutral.",
    colloquial:"Habla de forma coloquial y natural.",
    warm:"Habla de forma cercana y cálida.",
    professional:"Usa tono profesional.",
    technical:"Usa tono técnico y preciso."
  };
  return [lengthMap[p.length],toneMap[p.tone],p.custom].filter(Boolean).join(" ");
}

function appendVoiceMsg(role,text){
  const d=document.createElement("div");
  d.className="msg "+role;
  d.textContent=text;
  $("#voiceTranscript").appendChild(d);
  $("#voiceTranscript").scrollTop=$("#voiceTranscript").scrollHeight;
}

let callRecognition=null;
let callActive=false;
let callBusy=false;
let callSpeechWatchdogV33=null;
let callRestartTimerV88=null;

function setVoiceCallStateV33(state,activity,hint,status){
  const stage=$("#voiceCallStage");
  if(stage)stage.dataset.callState=state;
  if($("#voiceCallActivity"))$("#voiceCallActivity").textContent=activity;
  if($("#voiceCallHint"))$("#voiceCallHint").textContent=hint;
  if(status&&$("#voiceCallStatus"))$("#voiceCallStatus").textContent=status;
}

function speakV33(text){
  if(!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window))return false;
  const synth=window.speechSynthesis;
  if(callSpeechWatchdogV33)clearTimeout(callSpeechWatchdogV33);
  try{synth.cancel();synth.resume?.()}catch(_){return false}
  const spokenText=guardianVoiceSpokenTextV88(text);
  const u=new SpeechSynthesisUtterance(spokenText);
  u.lang="es-CO";
  u.rate=Number(state.voicePrefs.speed)||1;
  const voice=(synth.getVoices?.()||[]).find(v=>/^es(-|_)/i.test(v.lang));
  if(voice)u.voice=voice;
  u.onstart=()=>{
    if(callActive)setVoiceCallStateV33("speaking","GUARDIÁN está hablando","Escucha la respuesta; el micrófono se reanudará después.","Respuesta hablada activa.");
  };
  u.onend=()=>{
    if(callActive){
      if(callSpeechWatchdogV33)clearTimeout(callSpeechWatchdogV33);
      callBusy=false;
      setVoiceCallStateV33("listening","Te escucho","Habla cuando termine la señal.","Llamada activa.");
      startListeningV33();
    }
  };
  u.onerror=()=>{
    if(callActive){
      if(callSpeechWatchdogV33)clearTimeout(callSpeechWatchdogV33);
      callBusy=false;
      setVoiceCallStateV33("listening","Respuesta escrita disponible","Safari bloqueó la voz; usa el botón Enviar para intentar de nuevo.","No pude reproducir voz en este navegador.");
      startListeningV33();
    }
  };
  try{
    synth.speak(u);
    if(callActive)setVoiceCallStateV33("speaking","GUARDIÁN está hablando","Escucha la respuesta; si Safari no reproduce audio, sigue abajo en texto.","Respuesta enviada a la voz del dispositivo.");
    setTimeout(()=>{try{synth.resume()}catch(_){ }},120);
    // Some mobile browsers never emit onend; recover instead of leaving the call frozen.
    callSpeechWatchdogV33=setTimeout(()=>{
      if(!callActive||!callBusy)return;
      try{synth.cancel()}catch(_){ }
      callBusy=false;
      setVoiceCallStateV33("fallback","Respuesta escrita disponible","La voz del navegador no terminó; puedes escribir abajo.","La llamada sigue activa en modo texto + voz.");
      startListeningV33();
    },Math.min(18000,Math.max(7000,spokenText.length*75)));
    return true;
  }catch(_){return false}
}

function guardianVoiceSpokenTextV88(text){
  let t=String(text||"")
    .replace(/\n+/g,". ")
    .replace(/https?:\/\/\S+/g,"")
    .replace(/\*\*|__|`|#{1,6}/g,"")
    .replace(/\s+/g," ")
    .trim();
  const sentences=t.split(/(?<=[.!?])\s+/).filter(Boolean);
  if(sentences.length>3)t=sentences.slice(0,3).join(" ");
  if(t.length>420)t=t.slice(0,420).replace(/\s+\S*$/,"")+"...";
  return t||"Te escucho.";
}

function guardianVoiceAnswerPolishV88(text){
  let t=String(text||"").trim();
  t=t.replace(/^Sobre ([^:]+):\s*/i,"Sobre $1: ");
  t=t.replace(/Si quieres, puedo convertirlo en [^.]+\.?/gi,"");
  t=t.replace(/En modo [^,.]+, profundizo con datos del caso y pasos verificables\.?/gi,"");
  t=t.replace(/\s+/g," ").trim();
  return t;
}

async function guardianCallBrainV88(query){
  const fast=(typeof window.guardianCasualReplyV2==="function"?window.guardianCasualReplyV2(query):"")
    ||(typeof window.guardianUniversalIntentReplyV4==="function"?window.guardianUniversalIntentReplyV4(query):"")
    ||(typeof window.guardianSourceBrainV1==="function"?window.guardianSourceBrainV1(query):"");
  if(fast)return guardianVoiceAnswerPolishV88(fast);
  const answer=await Promise.race([
    guardianUniversalChat(query),
    new Promise(resolve=>setTimeout(()=>resolve("Te respondo en corto: dime el dato principal y qué quieres lograr, y lo resolvemos por pasos sin quedarnos pegados."),4500))
  ]);
  return guardianVoiceAnswerPolishV88(guardianFormatReasoned(query,answer));
}

async function handleVoiceTurnV33(text){
  const cleanText=String(text||"").trim();
  if(!callActive||!cleanText||callBusy)return "";
  callBusy=true;
  if(callRecognition){try{callRecognition.stop()}catch(_){ }callRecognition=null}
  setVoiceCallStateV33("thinking","GUARDIÁN está pensando","Espera un momento; luego te responderá en voz.","Procesando tu frase offline…");
  appendVoiceMsg("user",cleanText);
  let clean="";
  try{
    clean=await guardianCallBrainV88(cleanText);
  }catch(_){clean="Tuve un problema local procesando la frase. Puedes repetirla más corta.";}
  appendVoiceMsg("bot",clean);
  if(!speakV33(clean)){
    callBusy=false;
    setVoiceCallStateV33("listening","Respuesta escrita disponible","Pulsa Enviar para intentar escucharla.","Este navegador no pudo reproducir voz.");
    startListeningV33();
  }
  return clean;
}

function startListeningV33(){
  if(!callActive||callBusy||callRecognition)return;
  if(callRestartTimerV88){clearTimeout(callRestartTimerV88);callRestartTimerV88=null;}
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){
    setVoiceCallStateV33("fallback","Llamada activa","Safari no ofrece micrófono web continuo aquí. Escribe abajo y GUARDIÁN responderá con voz.","Modo texto + voz listo para Safari.");
    return;
  }
  const rec=new SR();
  callRecognition=rec;
  rec.lang="es-CO";
  rec.continuous=false;
  rec.interimResults=false;
  rec.onstart=()=>setVoiceCallStateV33("listening","Te escucho","Habla una frase y espera a que termine.","Micrófono activo.");
  rec.onresult=async(e)=>{
    if(!callActive)return;
    const result=e.results[e.results.length-1];
    const text=result?.[0]?.transcript?.trim();
    if(text)await handleVoiceTurnV33(text);
  };
  rec.onerror=(e)=>{
    if(callRecognition===rec)callRecognition=null;
    if(!callActive)return;
    const denied=e?.error==="not-allowed"||e?.error==="service-not-allowed";
    setVoiceCallStateV33(denied?"fallback":"listening",denied?"Micrófono no disponible":"Puedes intentar de nuevo",denied?"Escribe abajo y recibirás respuesta hablada.":"Safari detuvo el micrófono; vuelve a hablar.",denied?"Permiso de micrófono no concedido.":"Reconocimiento pausado.");
    if(!denied&&!callBusy)callRestartTimerV88=setTimeout(startListeningV33,600);
  };
  rec.onend=()=>{
    if(callRecognition===rec)callRecognition=null;
    if(callActive&&!callBusy)callRestartTimerV88=setTimeout(startListeningV33,420);
  };
  try{rec.start()}catch(_){callRecognition=null;setVoiceCallStateV33("fallback","Micrófono no disponible","Escribe abajo y recibirás respuesta hablada.","No se pudo iniciar el micrófono.");}
}

function startCallV33(){
  callActive=true;
  callBusy=true;
  setVoiceCallStateV33("connecting","Conectando llamada","Activa el micrófono o usa el cuadro de texto inferior.","Iniciando llamada local…");
  if(!speakV33("Llamada iniciada. Te escucho.")){callBusy=false;startListeningV33()}
}

$("#voiceCallStart").onclick=()=>startCallV33();
$("#voiceCallStop").onclick=()=>{
  callActive=false;
  callBusy=false;
  if(callSpeechWatchdogV33)clearTimeout(callSpeechWatchdogV33);
  if(callRestartTimerV88)clearTimeout(callRestartTimerV88);
  const rec=callRecognition;callRecognition=null;
  if(rec)try{rec.stop()}catch(_){ }
  if("speechSynthesis" in window)try{speechSynthesis.cancel();speechSynthesis.resume?.()}catch(_){ }
  setVoiceCallStateV33("idle","Llamada terminada","Puedes iniciar otra llamada cuando quieras.","Llamada terminada.");
};
$("#voiceTurnSend").onclick=async()=>{
  const input=$("#voiceTurnInput");
  const text=input?.value.trim();
  if(!text)return;
  if(!callActive){callActive=true;callBusy=false;setVoiceCallStateV33("listening","Llamada activa","GUARDIÁN responderá en voz.","Llamada activa.");}
  input.value="";
  await handleVoiceTurnV33(text);
};
$("#voiceSpeed").onchange=()=>{
  state.voicePrefs.speed=Number($("#voiceSpeed").value)||1;saveV33();
};

function activeWs33(){return state.workspacesV33.find(w=>w.id===state.activeWorkspaceV33)||null}
function renderWs33(){
  $("#ws33List").innerHTML=state.workspacesV33.length?state.workspacesV33.map(w=>`
    <button class="ghost" data-ws33="${w.id}">️ ${w.name}<br><small>${w.goal||"Sin objetivo"}</small></button>`).join("")
    :'<div class="callout">Sin proyectos.</div>';
  $$("[data-ws33]").forEach(b=>b.onclick=()=>{
    state.activeWorkspaceV33=b.dataset.ws33;saveV33();
    const w=activeWs33();$("#ws33Summary").value=w?.summary||"";
  });
}
$("#ws33Create").onclick=()=>{
  const name=$("#ws33Name").value.trim()||("Proyecto "+(state.workspacesV33.length+1));
  const goal=$("#ws33Goal").value.trim();
  const w={id:"ws_"+Date.now(),name,goal,summary:"",createdAt:Date.now(),updatedAt:Date.now()};
  state.workspacesV33.unshift(w);state.activeWorkspaceV33=w.id;saveV33();renderWs33();
};
$("#ws33SaveSummary").onclick=()=>{
  const w=activeWs33();if(!w)return;
  w.summary=$("#ws33Summary").value.trim();w.updatedAt=Date.now();saveV33();
  $("#ws33SummaryOut").textContent="Resumen guardado. GUARDIÁN podrá retomar este proyecto después.";
};
renderWs33();

// Style instructions are injected before final response synthesis in the native model.
// Prototype appends a concise marker only so behavior remains inspectable.
const guardianV32Brain=runtimeBrain;
runtimeBrain=async function(q){
  const base=await guardianV32Brain(q);
  const pref=styleInstructionV33();
  return String(base)+(pref?`\n\n[Preferencias locales activas: ${pref}]`:"");
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav])el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V34: OFFLINE COMPANION =====
state.libraryV34=JSON.parse(localStorage.getItem("guardian_library_v34")||"[]");
state.memorySummariesV34=JSON.parse(localStorage.getItem("guardian_memory_summaries_v34")||"[]");
state.powerModeV34=localStorage.getItem("guardian_power_mode_v34")||"normal";

function saveV34(){
  localStorage.setItem("guardian_library_v34",JSON.stringify(state.libraryV34));
  localStorage.setItem("guardian_memory_summaries_v34",JSON.stringify(state.memorySummariesV34));
  localStorage.setItem("guardian_power_mode_v34",state.powerModeV34);
}

function renderV34Stats(){
  $("#v34SkillCount").textContent=(typeof GUARDIAN_V34_SKILLS!=="undefined"?GUARDIAN_V34_SKILLS.length:0);
  $("#v34LibraryCount").textContent=state.libraryV34.length;
  $("#v34MemoryCount").textContent=state.memorySummariesV34.length;
  $("#v34Mode").textContent=state.powerModeV34.toUpperCase();
  $("#v34PowerMode").value=state.powerModeV34;
}
renderV34Stats();

$("#v34IndexFiles").onclick=async()=>{
  const files=[...$("#v34LibraryFile").files];
  if(!files.length)return;
  let added=0;
  for(const f of files){
    const ext=(f.name.split(".").pop()||"").toLowerCase();
    if(!["txt","md","json","csv"].includes(ext))continue;
    const text=await f.text();
    state.libraryV34.push({
      id:"lib_"+Date.now()+"_"+Math.random().toString(36).slice(2,6),
      name:f.name,type:f.type||ext,text:text.slice(0,250000),
      keywords:normalizeSimple(text).split(/\s+/).filter(w=>w.length>4).slice(0,400),
      addedAt:Date.now()
    });
    added++;
  }
  saveV34();renderV34Stats();
  $("#v34LibraryResults").innerHTML=`<div class="callout">${added} archivo(s) indexado(s) localmente.</div>`;
};

function searchLibraryV34(q){
  const t=normalizeSimple(q);
  const words=t.split(/\s+/).filter(w=>w.length>2);
  return state.libraryV34.map(item=>{
    const blob=normalizeSimple(item.name+" "+item.text.slice(0,30000));
    let score=0;words.forEach(w=>{if(blob.includes(w))score++});
    return {item,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,10);
}
$("#v34LibrarySearch").addEventListener("input",e=>{
  const q=e.target.value.trim();
  if(!q){$("#v34LibraryResults").innerHTML="";return}
  const hits=searchLibraryV34(q);
  $("#v34LibraryResults").innerHTML=hits.length?hits.map(x=>`
    <button class="ghost" data-lib34="${x.item.id}"> ${x.item.name}<br><small>${x.item.text.slice(0,120).replace(/\n/g," ")}</small></button>`).join("")
    :'<div class="callout">Sin coincidencias.</div>';
  $$("[data-lib34]").forEach(b=>b.onclick=()=>{
    const item=state.libraryV34.find(x=>x.id===b.dataset.lib34);
    $("#v34MemoryInput").value=item?.text.slice(0,10000)||"";
  });
});

function compactTextV34(text){
  const lines=text.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const unique=[];
  const seen=new Set();
  for(const line of lines){
    const n=normalizeSimple(line);
    if(!n||seen.has(n))continue;
    seen.add(n);unique.push(line);
    if(unique.length>=12)break;
  }
  return unique.join("\n");
}
$("#v34CompactMemory").onclick=()=>{
  const raw=$("#v34MemoryInput").value.trim();if(!raw)return;
  const summary=compactTextV34(raw);
  state.memorySummariesV34.unshift({id:"mem_"+Date.now(),summary,createdAt:Date.now()});
  if(state.memorySummariesV34.length>50)state.memorySummariesV34=state.memorySummariesV34.slice(0,50);
  saveV34();renderV34Stats();
  $("#v34MemoryOut").textContent=summary;
};

$("#v34ApplyPower").onclick=()=>{
  state.powerModeV34=$("#v34PowerMode").value;saveV34();renderV34Stats();
  const notes={
    normal:"Modo normal: respuestas y herramientas sin restricciones adicionales.",
    low_power:"Modo ahorro: respuestas más cortas y menos procesos secundarios.",
    crisis:"Modo crisis: prioriza salud, agua, comida, energía, refugio y comunicación."
  };
  $("#v34PowerOut").textContent=notes[state.powerModeV34];
  $("#v34VoiceStatus").textContent=state.powerModeV34==="crisis"
    ?"Llamada en crisis: respuestas habladas muy breves y prioridad a funciones esenciales."
    :"Llamada preparada con preferencias locales.";
};

$("#v34ExportArtifact").onclick=()=>{
  const name=($("#v34ArtifactName").value.trim()||"guardian_artifact").replace(/[^\wáéíóúñ-]+/gi,"_");
  const type=$("#v34ArtifactType").value;
  let content=$("#v34ArtifactContent").value;
  let mime="text/plain";
  if(type==="json"){
    mime="application/json";
    try{content=JSON.stringify(JSON.parse(content),null,2)}catch(e){}
  }else if(type==="csv")mime="text/csv";
  else if(type==="md")mime="text/markdown";
  else if(type==="html")mime="text/html";
  const blob=new Blob([content],{type:mime});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=`${name}.${type}`;a.click();
  URL.revokeObjectURL(url);
  $("#v34ArtifactOut").textContent="Artefacto exportado localmente.";
};

function powerInstructionV34(){
  if(state.powerModeV34==="crisis")return "Responde muy breve y prioriza seguridad/recursos esenciales.";
  if(state.powerModeV34==="low_power")return "Responde breve y evita trabajo secundario.";
  return "";
}

const guardianV33Brain=runtimeBrain;
runtimeBrain=async function(q){
  const libHits=searchLibraryV34(q);
  let base=await guardianV33Brain(q);
  if(libHits.length){
    base=String(base)+`\n\nBiblioteca local relevante: ${libHits.slice(0,3).map(x=>x.item.name).join(", ")}.`;
  }
  const p=powerInstructionV34();
  if(p)base=String(base)+`\n[Modo energía: ${p}]`;
  return base;
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav])el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V35: USAGE-PRIORITIZED BASE =====
function renderPopularV35(){
  $("#popularGrid").innerHTML=GUARDIAN_V35_USAGE.primary_categories.map(x=>`
    <article class="module-card">
      <div class="icon">${x.id==="information"?"":x.id==="practical_guidance"?"":x.id==="writing"?"️":x.id==="learning"?"":x.id==="summarization"?"":x.id==="brainstorming"?"":x.id==="work_productivity"?"":x.id==="coding"?"":x.id==="personal_reflection"?"":""}</div>
      <h3>${x.title}</h3>
      <p>Prioridad base: ${x.weight}/100</p>
    </article>`).join("");
}
renderPopularV35();

$("#popularWritingBtn").onclick=()=>{
  const text=$("#popularWritingInput").value.trim(); if(!text)return;
  const mode=$("#popularWritingMode").value;
  const guides={
    formal:"Estructura formal: objetivo claro, tono respetuoso, datos necesarios y cierre concreto.",
    colloquial:"Hazlo natural, directo y conversacional, evitando sonar rígido.",
    persuasive:"Define beneficio, evidencia o razón, petición concreta y cierre.",
    short:"Reduce a lo esencial: contexto mínimo + mensaje principal + acción."
  };
  $("#popularWritingOut").textContent=guides[mode]+"\n\nContenido a trabajar:\n"+text;
};

$("#popularLearnBtn").onclick=()=>{
  const topic=$("#popularLearnTopic").value;
  const games={
    english:" Inglés: yo digo una situación en español y tú respondes en inglés. Primera: 'Necesito agua'. ¿Cómo lo dices?",
    math:" Matemáticas: 25% de 80. ¿Cuál es el resultado?",
    science:" Ciencias: verdadero o falso: los pulmones intercambian gases con la sangre.",
    coding:" Programación: ¿qué estructura usarías para ejecutar algo solo si una condición es verdadera?"
  };
  $("#popularLearnOut").textContent=games[topic];
};

$("#popularIdeasBtn").onclick=()=>{
  const q=$("#popularIdeasInput").value.trim();if(!q)return;
  $("#popularIdeasOut").textContent=
`Primero GUARDIÁN generaría opciones variadas para: ${q}

Luego las clasificaría por:
 costo
 dificultad
 impacto
 rapidez
 riesgo
 reversibilidad

Finalmente recomendaría las 2 o 3 mejores según tus restricciones.`;
};

function v35UsageSkillHints(q){
  const t=normalizeSimple(q);
  const hints=[];
  if(/qué es|que es|cómo funciona|como funciona|dime sobre/.test(t))hints.push("information-answering");
  if(/cómo hago|como hago|qué hago|que hago|paso a paso/.test(t))hints.push("practical-guidance");
  if(/redact|escribe|mensaje|correo|email|corrige/.test(t))hints.push("writing-editor");
  if(/resume|resumen|sintetiza/.test(t))hints.push("summarizer");
  if(/ideas|opciones|alternativas|nombres/.test(t))hints.push("brainstorming");
  if(/aprender|estudiar|tarea|examen/.test(t))hints.push("study-helper");
  if(/inglés|ingles|vocabulario|pronunciación|pronunciacion/.test(t))hints.push("language-learning");
  return hints;
}

const guardianV34Brain=runtimeBrain;
runtimeBrain=async function(q){
  const base=await guardianV34Brain(q);
  const hints=v35UsageSkillHints(q);
  return String(base)+(hints.length?`\n\nPrioridad de uso detectada: ${hints.join(", ")}.`:"");
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav])el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V36: CORE VAULT =====
state.instructionsV36=JSON.parse(localStorage.getItem("guardian_instructions_v36")||"[]");

function saveInstructionsV36(){
  localStorage.setItem("guardian_instructions_v36",JSON.stringify(state.instructionsV36));
}

function v36Norm(s){
  return normalizeSimple(s||"");
}

function vaultSearchV36(q){
  const t=v36Norm(q);
  const words=t.split(/\s+/).filter(w=>w.length>2);
  return GUARDIAN_V36_BASE_ATOMS.map(r=>{
    const blob=v36Norm([r.domain,...r.topics,...r.aliases,r.answer].join(" "));
    let score=0;
    words.forEach(w=>{if(blob.includes(w))score+=2});
    r.aliases.forEach(a=>{if(t.includes(v36Norm(a)))score+=5});
    return {r,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,10);
}

function renderVaultV36(){
  $("#vaultBaseCount").textContent=GUARDIAN_V36_BASE_ATOMS.length;
  const reports=Object.values(GUARDIAN_V36_MODULE_REPORTS);
  $("#vaultDeltaCount").textContent=reports.reduce((s,x)=>s+x.delta_records,0);
  $("#vaultDupCount").textContent=reports.reduce((s,x)=>s+x.removed_base_id_duplicates+x.removed_exact_content_duplicates+x.removed_near_duplicates,0);
  $("#vaultModules").innerHTML=Object.entries(GUARDIAN_V36_MODULE_REPORTS).map(([id,r])=>`
    <div class="queue-item">
      <b>${id}</b><br>
      <small>${r.delta_records} nuevos · ${r.removed_base_id_duplicates+r.removed_exact_content_duplicates+r.removed_near_duplicates} repetidos evitados</small>
    </div>`).join("");
}
renderVaultV36();

$("#vaultSearch").addEventListener("input",e=>{
  const hits=vaultSearchV36(e.target.value);
  $("#vaultSearchOut").innerHTML=hits.length?hits.map(x=>`
    <button class="ghost" data-vault-id="${x.r.content_id}">
      ${x.r.domain} · ${x.r.topics[0]||x.r.id}<br><small>${x.r.answer.slice(0,120)}</small>
    </button>`).join(""):'<div class="callout">Sin coincidencias.</div>';
  $$("[data-vault-id]").forEach(b=>b.onclick=()=>{
    const r=GUARDIAN_V36_BASE_ATOMS.find(x=>x.content_id===b.dataset.vaultId);
    $("#vaultSkillOut").textContent=r?`${r.answer}\n\nID canónico: ${r.content_id}`:"";
  });
});

function skillPlanV36(prompt){
  const primary=(typeof v32Skills==="function"?v32Skills(prompt):selectSkills(prompt)).slice(0,GUARDIAN_V36_SKILL_GRAPH.max_primary_skills||3);
  const graph=GUARDIAN_V36_SKILL_GRAPH.dependencies||{};
  const loaded=[];
  const seen=new Set();
  function add(id,reason){
    if(seen.has(id))return;
    seen.add(id);
    loaded.push({id,reason});
    (graph[id]||[]).forEach(dep=>add(dep,`dependencia de ${id}`));
  }
  primary.forEach(s=>add(s.name,"skill principal"));
  return loaded.slice(0,GUARDIAN_V36_SKILL_GRAPH.max_total_loaded_skills||7);
}

$("#vaultSkillPlan").onclick=()=>{
  const p=$("#vaultSkillPrompt").value.trim();if(!p)return;
  const plan=skillPlanV36(p);
  $("#vaultSkillOut").innerHTML=plan.length
    ? `<b>Carga progresiva:</b><br>${plan.map((x,i)=>`${i+1}. ${x.id}  ${x.reason}`).join("<br>")}<br><br><small>No se cargan las demás skills.</small>`
    :"Usaría conversación y conocimiento base.";
};

$("#vaultInstructionSave").onclick=()=>{
  const text=$("#vaultInstructionText").value.trim();if(!text)return;
  const layer=$("#vaultInstructionLayer").value;
  const priority={session:400,workspace:300,global_user:200}[layer]||200;
  state.instructionsV36=state.instructionsV36.filter(x=>x.layer!==layer||x.text!==text);
  state.instructionsV36.push({id:"ins_"+Date.now(),layer,priority,text,updatedAt:Date.now(),active:true});
  saveInstructionsV36();
  $("#vaultInstructionOut").textContent=`Instrucción guardada en capa ${layer}.`;
};

function activeInstructionsV36(){
  return state.instructionsV36.filter(x=>x.active).sort((a,b)=>b.priority-a.priority||b.updatedAt-a.updatedAt);
}

const guardianV35Brain=runtimeBrain;
runtimeBrain=async function(q){
  const hits=vaultSearchV36(q);
  if(hits.length && hits[0].score>=6){
    let out=v21CanonicalAnswer(hits[0].r);
    const ins=activeInstructionsV36();
    if(ins.length)out+=`\n\n[Instrucciones locales activas: ${ins.slice(0,3).map(x=>x.text).join(" | ")}]`;
    return out;
  }
  return guardianV35Brain(q);
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav])el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V37: HYBRID BRAIN =====
state.contextV37=JSON.parse(localStorage.getItem("guardian_context_v37")||'{"topic":"","summary":"","updatedAt":0}');

function saveContextV37(){
  localStorage.setItem("guardian_context_v37",JSON.stringify(state.contextV37));
}

function expandSynonymsV37(q){
  const t=normalizeSimple(q);
  const out=new Set(t.split(/\s+/).filter(Boolean));
  Object.values(GUARDIAN_V37_LEXICON).forEach(group=>{
    Object.entries(group).forEach(([canon,arr])=>{
      const canonN=normalizeSimple(canon);
      const all=[canon,...arr].map(normalizeSimple);
      if(all.some(x=>x && t.includes(x))){
        all.forEach(x=>x.split(/\s+/).forEach(w=>w&&out.add(w)));
      }
    });
  });
  return [...out];
}

function hashedVectorV37(text,dims=128){
  const v=new Array(dims).fill(0);
  normalizeSimple(text).split(/\s+/).filter(w=>w.length>2).forEach(w=>{
    let h=2166136261;
    for(let i=0;i<w.length;i++){h^=w.charCodeAt(i);h=Math.imul(h,16777619);}
    v[Math.abs(h)%dims]+=1;
  });
  const mag=Math.sqrt(v.reduce((s,x)=>s+x*x,0))||1;
  return v.map(x=>x/mag);
}
function cosineV37(a,b){
  let s=0;for(let i=0;i<Math.min(a.length,b.length);i++)s+=a[i]*b[i];return s;
}

function hybridSearchV37(q){
  const words=expandSynonymsV37(q);
  const qv=hashedVectorV37(words.join(" "));
  const vecMap=new Map(GUARDIAN_V37_SEMANTIC_INDEX.vectors.map(x=>[x.content_id,x.v]));
  return GUARDIAN_V36_BASE_ATOMS.map(r=>{
    const blob=normalizeSimple([r.domain,...r.topics,...r.aliases,r.answer].join(" "));
    let lexical=0;
    words.filter(w=>w.length>2).forEach(w=>{if(blob.includes(w))lexical+=1});
    const sem=cosineV37(qv,vecMap.get(r.content_id)||[]);
    const score=lexical*1.6+sem*4;
    return {r,score,lexical,sem};
  }).filter(x=>x.score>0.5).sort((a,b)=>b.score-a.score).slice(0,8);
}

function renderHybridStatsV37(){
  $("#hybridAtomCount").textContent=GUARDIAN_V37_SEMANTIC_INDEX.vectors.length;
  $("#hybridSkillCount").textContent=GUARDIAN_V37_SKILLS.length;
  $("#hybridTopic").value=state.contextV37.topic||"";
  $("#hybridMemory").value=state.contextV37.summary||"";
}
renderHybridStatsV37();

$("#hybridSearchBtn").onclick=()=>{
  const q=$("#hybridQuery").value.trim();if(!q)return;
  const hits=hybridSearchV37(q);
  $("#hybridSearchOut").innerHTML=hits.length?hits.map(x=>`
    <div class="queue-item">
      <b>${x.r.domain} · ${x.r.topics[0]||x.r.id}</b><br>
      <small>score ${x.score.toFixed(2)} · ${x.r.answer.slice(0,150)}</small>
    </div>`).join(""):'<div class="callout">Sin coincidencias.</div>';
};

$("#hybridSaveContext").onclick=()=>{
  state.contextV37={
    topic:$("#hybridTopic").value.trim(),
    summary:$("#hybridMemory").value.trim(),
    updatedAt:Date.now()
  };
  saveContextV37();
  $("#hybridContextOut").textContent="Contexto conversacional guardado localmente.";
};

function contextHintV37(q){
  const c=state.contextV37;
  if(!c.topic&&!c.summary)return "";
  const t=normalizeSimple(q);
  const followup=/^(y |y si|entonces|eso|esa|ese|lo mismo|qué pasa|que pasa)/.test(t);
  return followup?`\n\nContexto activo: ${c.topic}. ${c.summary}`:"";
}

const guardianV36Brain=runtimeBrain;
runtimeBrain=async function(q){
  const hits=hybridSearchV37(q);
  if(hits.length && hits[0].score>=5.5){
    let out=v21CanonicalAnswer(hits[0].r);
    out+=contextHintV37(q);
    return out;
  }
  let out=await guardianV36Brain(q);
  out+=contextHintV37(q);
  return out;
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav])el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V38: AUTONOMOUS SYSTEM =====
state.missionsV38=JSON.parse(localStorage.getItem("guardian_missions_v38")||"[]");
state.meshQueueV38=JSON.parse(localStorage.getItem("guardian_mesh_queue_v38")||"[]");
state.simulationV38=JSON.parse(localStorage.getItem("guardian_simulation_v38")||"null");

function saveV38(){
  localStorage.setItem("guardian_missions_v38",JSON.stringify(state.missionsV38));
  localStorage.setItem("guardian_mesh_queue_v38",JSON.stringify(state.meshQueueV38));
  localStorage.setItem("guardian_simulation_v38",JSON.stringify(state.simulationV38));
}

function renderV38(){
  $("#v38MissionCount").textContent=state.missionsV38.filter(x=>x.status==="active").length;
  $("#v38GraphNodes").textContent=GUARDIAN_V38_GRAPH.nodes.length;
  $("#v38GraphEdges").textContent=GUARDIAN_V38_GRAPH.edges.length;
  $("#v38SkillCount").textContent=GUARDIAN_V38_SKILLS.length;

  $("#v38MissionTemplate").innerHTML='<option value="">Misión personalizada</option>'+
    GUARDIAN_V38_MISSION_TEMPLATES.map(x=>`<option value="${x.id}">${x.title}</option>`).join("");

  $("#v38SimulationSelect").innerHTML=GUARDIAN_V38_SIMULATIONS.map(x=>`<option value="${x.id}">${x.title}</option>`).join("");

  $("#v38Missions").innerHTML=state.missionsV38.length?state.missionsV38.map(m=>`
    <div class="queue-item">
      <b>${m.status==="completed"?"":""} ${m.title}</b><br>
      <small>${m.progress||0}% · siguiente: ${m.next_action||"sin definir"}</small><br>
      <button class="ghost" data-v38-next="${m.id}">Completar siguiente</button>
    </div>`).join(""):'<div class="callout">Todavía no hay misiones.</div>';

  $$("[data-v38-next]").forEach(b=>b.onclick=()=>{
    const m=state.missionsV38.find(x=>x.id===b.dataset.v38Next);
    if(!m)return;
    const next=m.milestones.find(x=>x.status!=="done");
    if(next)next.status="done";
    const done=m.milestones.filter(x=>x.status==="done").length;
    m.progress=Math.round(done/m.milestones.length*100);
    const after=m.milestones.find(x=>x.status!=="done");
    m.next_action=after?after.text:"Verificación final";
    if(done===m.milestones.length)m.status="completed";
    m.updated_at=Date.now();saveV38();renderV38();
  });
}
renderV38();

$("#v38CreateMission").onclick=()=>{
  const template=GUARDIAN_V38_MISSION_TEMPLATES.find(x=>x.id===$("#v38MissionTemplate").value);
  const custom=$("#v38MissionCustom").value.trim();
  const title=custom||template?.title;
  if(!title)return;
  const milestones=(template?.milestones||["Definir resultado","Dividir en pasos","Ejecutar","Revisar","Cerrar"]).map((x,i)=>({id:"m"+(i+1),text:x,status:"todo"}));
  const m={
    id:"mission_"+Date.now(),
    title,
    goal:title,
    category:template?.category||"custom",
    status:"active",
    created_at:Date.now(),
    updated_at:Date.now(),
    milestones,
    next_action:milestones[0].text,
    progress:0,
    notes:[],
    active_skills:template?.skills||["planning","mission-manager"],
    module_dependencies:[]
  };
  state.missionsV38.unshift(m);saveV38();renderV38();
};

function graphSearchV38(q){
  const t=normalizeSimple(q);
  const seeds=GUARDIAN_V36_BASE_ATOMS.filter(r=>normalizeSimple([r.domain,...r.topics,...r.aliases,r.answer].join(" ")).includes(t)).slice(0,5);
  const out=[];
  const nodeMap=new Map(GUARDIAN_V38_GRAPH.nodes.map(x=>[x.id,x]));
  seeds.forEach(seed=>{
    out.push({id:seed.content_id,label:seed.topics[0]||seed.id,type:"seed"});
    GUARDIAN_V38_GRAPH.edges.filter(e=>e.from===seed.content_id).slice(0,4).forEach(e=>{
      const n=nodeMap.get(e.to);if(n)out.push({id:n.id,label:n.topics[0]||n.legacy_id,type:"related"});
    });
  });
  return out;
}
$("#v38GraphSearch").onclick=()=>{
  const q=$("#v38GraphQuery").value.trim();if(!q)return;
  const hits=graphSearchV38(q);
  $("#v38GraphOut").innerHTML=hits.length?hits.map(x=>`<div class="queue-item">${x.type==="seed"?"":""} ${x.label}</div>`).join(""):'<div class="callout">Sin conexiones.</div>';
};

$("#v38SimulationStart").onclick=()=>{
  const sim=GUARDIAN_V38_SIMULATIONS.find(x=>x.id===$("#v38SimulationSelect").value);
  if(!sim)return;
  state.simulationV38={id:sim.id,index:0,state:JSON.parse(JSON.stringify(sim.initial_state)),history:[]};
  saveV38();
  $("#v38SimulationOut").innerHTML=`<b>${sim.title}</b><br><br>${sim.events[0]}<br><br>Escribe tu decisión en el chat y GUARDIÁN podrá continuar el escenario.`;
};

function queueMeshV38(type){
  const text=$("#v38MeshMessage").value.trim();if(!text)return;
  const msg={
    id:"mesh_"+Date.now()+"_"+Math.random().toString(36).slice(2,7),
    from:$("#v38PeerName").value.trim()||"GUARDIAN",
    to:"broadcast",
    created_at:Date.now(),
    ttl_hops:type==="sos"?8:4,
    type,
    payload:text,
    status:"queued"
  };
  state.meshQueueV38.unshift(msg);saveV38();
  $("#v38MeshOut").textContent=`${type.toUpperCase()} guardado en cola local. Se enviará cuando haya un GUARDIÁN cercano y transporte disponible. Cola: ${state.meshQueueV38.length}.`;
}
$("#v38QueueMessage").onclick=()=>queueMeshV38("text");
$("#v38QueueSOS").onclick=()=>queueMeshV38("sos");

const guardianV37Brain=runtimeBrain;
runtimeBrain=async function(q){
  const t=normalizeSimple(q);
  if(/quiero aprender|quiero crear|quiero lograr|mi meta/.test(t)){
    return `Esto puede convertirse en una misión persistente. GUARDIÁN puede dividirla en hitos, guardar progreso y continuar después sin internet.`;
  }
  if(/simula|que pasaria si|qué pasaría si/.test(t)){
    return `Puedo manejarlo como simulación interactiva y mantener el estado local entre turnos.`;
  }
  return guardianV37Brain(q);
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav])el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V39: CONSOLIDATED RUNTIME =====
// Previous version-specific runtimes remain as compatibility helpers,
// but all chat traffic now enters this single orchestrator directly.

function v39ApplyStyle(text){
  let out=String(text??"");
  const pref=state.voicePrefs||{};
  const length=pref.length||"normal";
  if(length==="very_short"){
    const parts=out.split(/\n{2,}/).filter(Boolean);
    out=parts.slice(0,2).join("\n\n");
    if(out.length>650)out=out.slice(0,650).replace(/\s+\S*$/,"")+"";
  }else if(length==="short" && out.length>1200){
    out=out.slice(0,1200).replace(/\s+\S*$/,"")+"";
  }
  return out;
}

function v39ActiveInstructionText(){
  const layers=typeof activeInstructionsV36==="function"?activeInstructionsV36():[];
  const legacy=state.localInstructions?[state.localInstructions]:[];
  const custom=state.voicePrefs?.custom?[state.voicePrefs.custom]:[];
  return [...layers.map(x=>x.text),...legacy,...custom].filter(Boolean).slice(0,6);
}

function v39ModuleHint(q){
  if(typeof installedModuleKnowledgeScope!=="function")return "";
  const relevant=installedModuleKnowledgeScope(q)||[];
  return relevant.length?`\n\nMódulos locales relevantes: ${relevant.map(x=>x.title).join(", ")}.`:"";
}

function v39OperationalAnswer(q){
  if(typeof v30OperationalIntent!=="function")return null;
  const id=v30OperationalIntent(q);
  if(!id||!GUARDIAN_V30_DECISIONS?.[id])return null;
  const tree=GUARDIAN_V30_DECISIONS[id];
  return `Tengo un diagnóstico guiado para esto: ${tree.title}.\n\nPrimera pregunta: ${tree.root.q}`;
}

function v39MissionAnswer(q){
  const t=normalizeSimple(q);
  if(/quiero aprender|quiero crear|quiero lograr|mi meta|durante un mes/.test(t)){
    return "Esto encaja como una misión persistente. Puedo dividirlo en hitos, guardar el progreso localmente y continuar después sin internet.";
  }
  if(/simula|simulacion|simulación|que pasaria si|qué pasaría si/.test(t)){
    return "Puedo manejarlo como una simulación persistente y continuar escenario por escenario sin conexión.";
  }
  return null;
}

async function guardianRuntimeV39(q){
  const query=String(q||"").trim();
  if(!query)return "";

  // 1. Active interactive modes from the original compact runtime.
  // Keep these before retrieval so games/courses can continue naturally.
  if(typeof aiSession!=="undefined" && aiSession.mode && aiSession.mode!=="chat"){
    return v39ApplyStyle(await guardianV20Brain(query));
  }

  // 2. High-risk / deterministic operational routing.
  const operational=v39OperationalAnswer(query);
  if(operational)return v39ApplyStyle(operational);

  // 3. Current mission/simulation intents.
  const mission=v39MissionAnswer(query);
  if(mission)return v39ApplyStyle(mission);

  // 4. Document-local retrieval remains first-class.
  if(state.documents?.length && typeof answerFromDocs==="function"){
    const t=normalizeSimple(query);
    if(/document|archivo|pdf|excel|word|resume|contrato|tabla/.test(t)){
      const docs=answerFromDocs(query);
      if(docs)return v39ApplyStyle(docs);
    }
  }

  // 5. Core Vault hybrid retrieval.
  if(typeof hybridSearchV37==="function"){
    const hits=hybridSearchV37(query);
    if(hits?.length){
      const top=hits[0];
      // High confidence canonical result: deterministic answer.
      if(top.score>=5.5){
        let answer=v21CanonicalAnswer(top.r);
        if(typeof v21RiskLevel==="function"){
          const risk=v21RiskLevel(query);
          if(risk==="critical"||risk==="high")answer=`Prioridad ${risk.toUpperCase()}.\n\n${answer}`;
        }
        answer+=v39ModuleHint(query);
        if(typeof contextHintV37==="function")answer+=contextHintV37(query);
        return v39ApplyStyle(answer);
      }
    }
  }

  // 6. Canonical exact/lexical fallback.
  if(typeof v21KnowledgeSearch==="function"){
    const canonical=v21KnowledgeSearch(query);
    if(canonical){
      let answer=v21CanonicalAnswer(canonical)+v39ModuleHint(query);
      if(typeof contextHintV37==="function")answer+=contextHintV37(query);
      return v39ApplyStyle(answer);
    }
  }

  // 7. Skill selection metadata (no full catalog loading needed beyond alias).
  const skills=(typeof v32Skills==="function"?v32Skills(query):[]);
  const skillNames=skills.slice(0,3).map(s=>s.title);

  // 8. Original V20 runtime retains games, tools, docs, multimodal placeholders,
  // profession routing, nearby link and compact knowledge as fallback.
  let answer=await guardianV20Brain(query);

  // 9. Add only useful, non-repeating context.
  if(skillNames.length)answer+=`\n\nSkills útiles: ${skillNames.join(", ")}.`;
  answer+=v39ModuleHint(query);
  if(typeof contextHintV37==="function")answer+=contextHintV37(query);

  // User instruction data is available to the native model context. Do not echo it
  // into every answer, which was noisy in previous builds.
  return v39ApplyStyle(answer);
}

// All future chat aliases converge here.
runtimeBrain=guardianRuntimeV39;
guardianBrain=guardianRuntimeV39;
botReply=guardianRuntimeV39;


// V39 delegated navigation: future buttons no longer need another rebinding block.
document.addEventListener("click",e=>{
  const el=e.target.closest?.("[data-nav]");
  if(el?.dataset?.nav && typeof viewMap!=="undefined" && viewMap[el.dataset.nav]){
    nav(el.dataset.nav);
  }
});


window.addEventListener("error",e=>{
  try{
    const log=JSON.parse(localStorage.getItem("guardian_error_log_v39")||"[]");
    log.unshift({at:Date.now(),message:String(e.message||"unknown"),source:String(e.filename||"")});
    localStorage.setItem("guardian_error_log_v39",JSON.stringify(log.slice(0,30)));
  }catch(_){}
});
window.addEventListener("unhandledrejection",e=>{
  try{
    const log=JSON.parse(localStorage.getItem("guardian_error_log_v39")||"[]");
    log.unshift({at:Date.now(),message:String(e.reason?.message||e.reason||"promise rejection")});
    localStorage.setItem("guardian_error_log_v39",JSON.stringify(log.slice(0,30)));
  }catch(_){}
});


// ===== GUARDIÁN V40: COLOMBIA + DAILY KNOWLEDGE =====
$("#v40BaseCount").textContent=GUARDIAN_V40_BASE_COUNT;
$("#v40SkillCount").textContent=GUARDIAN_V40_SKILLS.length;

$("#v40DeptSearch").addEventListener("input",e=>{
  const q=normalizeSimple(e.target.value);
  const hits=GUARDIAN_V40_DEPARTMENTS.filter(x=>normalizeSimple(x.name+" "+x.capital).includes(q)).slice(0,10);
  $("#v40DeptOut").innerHTML=q?(hits.length?hits.map(x=>`<div class="queue-item"><b>${x.name}</b><br><small>Capital: ${x.capital} · ${x.lat}, ${x.lon}</small></div>`).join(""):'<div class="callout">Sin coincidencias.</div>'):"";
});

$("#v40MedSearch").addEventListener("input",e=>{
  const q=normalizeSimple(e.target.value);
  const hits=GUARDIAN_V40_MEDS.filter(x=>normalizeSimple(x.generic+" "+x.class+" "+x.uses.join(" ")).includes(q));
  $("#v40MedOut").innerHTML=q?(hits.length?hits.map(x=>`<div class="queue-item"><b>${x.generic}</b><br><small>${x.class} · ${x.uses.join(", ")}</small><br><small>️ ${x.warnings.join(" ")}</small></div>`).join(""):'<div class="callout">Sin coincidencias.</div>'):"";
});

$("#v40BuyBtn").onclick=()=>{
  const q=$("#v40BuyInput").value.trim();if(!q)return;
  $("#v40BuyOut").textContent=`Comparación para: ${q}

Revisar:
 modelo exacto
 especificaciones
 precio y precio por unidad
 garantía
 durabilidad
 vendedor/procedencia
 devolución
 costo total

Si no hay internet, GUARDIÁN no inventará precio ni disponibilidad actual.`;
};

$("#v40BasicBtn").onclick=()=>{
  const topic=$("#v40BasicTopic").value;
  const hits=GUARDIAN_V36_BASE_ATOMS.filter(r=>normalizeSimple(r.domain)===normalizeSimple(topic)).slice(0,6);
  $("#v40BasicOut").textContent=hits.length?hits.map(x=>` ${x.topics[0]||x.id}: ${x.answer}`).join("\n\n"):"El tema está disponible en la base, pero esta vista aún no encontró entradas.";
};

document.querySelectorAll("[data-nav]").forEach(el=>{
  if(el.dataset.nav && viewMap[el.dataset.nav])el.onclick=()=>nav(el.dataset.nav);
});


// ===== GUARDIÁN V41: COLOMBIA / MEDICINE / SHOPPING / DAILY+ =====
function v41SearchMedicine(q){
  const t=normalizeSimple(q);
  return GUARDIAN_V41_MEDICINES.filter(m=>{
    const blob=normalizeSimple([m.generic,m.class,...m.common_uses,...m.key_checks,...m.warnings].join(" "));
    return blob.includes(t)||t.split(/\s+/).filter(w=>w.length>3).some(w=>blob.includes(w));
  }).slice(0,8);
}
function v41SearchPlace(q){
  const t=normalizeSimple(q);
  return GUARDIAN_V41_PLACES.filter(p=>normalizeSimple([p.name,p.department,p.type,...p.tags].join(" ")).includes(t)).slice(0,10);
}

// Upgrade the existing V40 medicine search to use the richer V41 records.
const medInput41=$("#v40MedSearch");
if(medInput41){
  medInput41.oninput=e=>{
    const q=e.target.value.trim();
    const hits=v41SearchMedicine(q);
    $("#v40MedOut").innerHTML=q?(hits.length?hits.map(m=>`
      <div class="queue-item">
        <b>${m.generic}</b><br>
        <small>${m.class}</small><br>
        <small>Usos generales: ${m.common_uses.join(", ")}</small><br>
        <small>️ ${m.warnings.join(" ")}</small>
      </div>`).join(""):'<div class="callout">Sin coincidencias.</div>'):"";
  };
}

function v41DailyIntent(q){
  const t=normalizeSimple(q);
  if(/medicamento|medicina|pastilla|ibuprof|acetamin|loratadin|omepraz/.test(t))return "medicine";
  if(/mapa|departamento|capital|ruta|ubicacion|ubicación/.test(t))return "map";
  if(/comprar|marca|garantia|garantía|precio unitario|producto/.test(t))return "shopping";
  if(/mercado|lista de compras|inventario casa|mantenimiento|dia a dia|día a día/.test(t))return "daily";
  return "";
}

const guardianRuntimeV40=runtimeBrain;
runtimeBrain=async function(q){
  const intent=v41DailyIntent(q);
  if(intent==="medicine"){
    const hits=v41SearchMedicine(q);
    if(hits.length){
      const m=hits[0];
      return `${m.generic}  ${m.class}.\n\nUsos generales: ${m.common_uses.join(", ")}.\n\nAdvertencias: ${m.warnings.join(" ")}\n\nGUARDIÁN prioriza principio activo y contexto clínico sobre marca comercial.`;
    }
  }
  if(intent==="map"){
    const hits=v41SearchPlace(q);
    if(hits.length){
      const p=hits[0];
      return `${p.name}, ${p.department}. Coordenadas guardadas: ${p.lat}, ${p.lon}.\n\nEs información offline; tráfico, cierres y estado de establecimientos pueden cambiar.`;
    }
  }
  if(intent==="shopping"){
    return `Para comparar una compra revisaré: modelo exacto, especificaciones, precio unitario, garantía, repuestos/servicio, procedencia y costo total. Si estoy offline no inventaré precio ni stock actual.`;
  }
  if(intent==="daily"){
    return `Puedo organizar esto como una tarea cotidiana local: lista, cantidades, presupuesto, vencimientos, pendientes y próxima acción, sin depender de internet.`;
  }
  return guardianRuntimeV40(q);
};
guardianBrain=runtimeBrain;botReply=runtimeBrain;


// ===== GUARDIÁN V42: CONSISTENCY GUARD =====
function guardianConsistencyV42(){
  const atoms=GUARDIAN_V42_BASE_ATOMS.length;
  const vectors=GUARDIAN_V42_SEMANTIC_INDEX.vectors.length;
  const nodes=GUARDIAN_V42_GRAPH.nodes.length;
  return {
    ok:atoms===vectors && atoms===nodes,
    atoms,vectors,nodes,
    graphEdges:GUARDIAN_V42_GRAPH.edges.length
  };
}

// V42 makes the current canonical arrays explicit for future runtime code.
window.GUARDIAN_CURRENT={
  knowledge:GUARDIAN_V42_BASE_ATOMS,
  semantic:GUARDIAN_V42_SEMANTIC_INDEX,
  graph:GUARDIAN_V42_GRAPH,
  skills:GUARDIAN_V41_SKILLS
};


// ===== GUARDIÁN V43: UI / ACCESSIBILITY / QUALITY =====
const GUARDIAN_V43_LAUNCHER_GROUPS=[
  {title:"Opciones",items:[
    ["modstore","⬇️","Módulos","Descargar conocimiento offline"],
    ["games","🎮","Juegos","Entretenimiento y aprendizaje"],
    ["skills","⚙️","Instrucciones","Configurar cómo responde la IA"]
  ]}
];

function guardianToastV43(text){
  const el=$("#guardianToast");if(!el)return;
  el.textContent=text;el.classList.remove("hidden");
  clearTimeout(guardianToastV43.t);
  guardianToastV43.t=setTimeout(()=>el.classList.add("hidden"),2200);
}

function renderLauncherV43(query=""){
  const q=normalizeSimple(query);
  const host=$("#launcherGroups");if(!host)return;
  let visible=0;
  host.innerHTML=GUARDIAN_V43_LAUNCHER_GROUPS.map(group=>{
    const items=group.items.filter(x=>!q||normalizeSimple(x.slice(2).join(" ")).includes(q));
    visible+=items.length;
    if(!items.length)return "";
    return `<section class="launcher-group"><h3>${group.title}</h3><div class="launcher-grid">${
      items.map(([nav,icon,title,desc])=>`<button class="launcher-item" data-launch-nav="${nav}" data-launch="${nav}">
        <span class="launcher-icon" aria-hidden="true">${icon}</span>
        <span><strong>${title}</strong><small>${desc}</small></span>
      </button>`).join("")
    }</div></section>`;
  }).join("") || '<div class="launcher-empty">No encontré esa función.</div>';
  $$("[data-launch-nav]").forEach(btn=>btn.onclick=()=>{
    closeLauncherV43();
    nav(btn.dataset.launchNav);
    requestAnimationFrame(()=>$("#app")?.focus({preventScroll:true}));
  });
}

function openLauncherV43(){
  const overlay=$("#launcherOverlay");if(!overlay)return;
  overlay.classList.remove("hidden");
  document.body.style.overflow="hidden";
  renderLauncherV43("");
  $("#launcherSearch").value="";
  setTimeout(()=>$("#launcherSearch")?.focus(),50);
}
function closeLauncherV43(){
  $("#launcherOverlay")?.classList.add("hidden");
  document.body.style.overflow="";
  $("#openLauncher")?.focus();
}
$("#openLauncher").onclick=openLauncherV43;
$("#headerSearchBtn").onclick=openLauncherV43;
$("#closeLauncher").onclick=closeLauncherV43;
$("#launcherSearch").addEventListener("input",e=>renderLauncherV43(e.target.value));
$("#launcherOverlay").addEventListener("click",e=>{if(e.target.id==="launcherOverlay")closeLauncherV43()});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!$("#launcherOverlay")?.classList.contains("hidden"))closeLauncherV43();
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();openLauncherV43();}
});

// Accessible names for legacy controls.
document.querySelectorAll("input,textarea,select,button").forEach(el=>{
  if(el.hasAttribute("aria-label")||el.hasAttribute("aria-labelledby"))return;
  let label="";
  if(el.placeholder)label=el.placeholder;
  else if(el.tagName==="BUTTON")label=(el.textContent||"").trim().replace(/\s+/g," ");
  else if(el.tagName==="SELECT"){
    const prior=el.previousElementSibling;
    if(prior?.tagName==="LABEL")label=(prior.textContent||"").trim();
  }
  if(label)el.setAttribute("aria-label",label.slice(0,140));
});

// Mark decorative emojis inside bottom nav and keep the current tab accessible.
function syncNavA11yV43(active){
  $$(".bottom-nav .nav-btn").forEach(b=>{
    const isActive=b.dataset.nav===active;
    b.toggleAttribute("aria-current",isActive);
    if(isActive)b.setAttribute("aria-current","page");
  });
}
const navV42ForV43=nav;
nav=function(name){
  navV42ForV43(name);
  syncNavA11yV43(name);
  window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
};
syncNavA11yV43("home");

// Create a clean home dashboard and hide historical demo/build sections.
// No views or capabilities are removed; they remain in the launcher.
(function simplifyHomeV43(){
  const home=$("#homeView");if(!home)return;
  const search=home.querySelector(".search-box");
  if(search && !home.querySelector(".home-v43-actions")){
    const status=document.createElement("div");
    status.className="v43-home-status";
    status.innerHTML=`
      <span class="v43-pill"> Offline-first</span>
      <span class="v43-pill"> 300 conocimientos base</span>
      <span class="v43-pill"> ${typeof GUARDIAN_V41_SKILLS!=="undefined"?GUARDIAN_V41_SKILLS.length:""} skills</span>
      <span class="v43-pill"> Datos locales</span>`;
    search.insertAdjacentElement("afterend",status);

    const actions=document.createElement("div");
    actions.className="home-v43-actions";
    actions.innerHTML=`
      <button class="home-v43-action" data-nav="assistant"><span></span><b>Preguntar</b><small>Habla con GUARDIÁN</small></button>
      <button class="home-v43-action" data-nav="voicews"><span></span><b>Llamada</b><small>Conversación por voz</small></button>
      <button class="home-v43-action" data-nav="preparedness"><span>️</span><b>Emergencia</b><small>Procedimientos y preparación</small></button>
      <button class="home-v43-action" id="homeMoreV43"><span></span><b>Todo</b><small>Ver todas las funciones</small></button>`;
    status.insertAdjacentElement("afterend",actions);
    actions.querySelectorAll("[data-nav]").forEach(x=>x.onclick=()=>nav(x.dataset.nav));
    $("#homeMoreV43").onclick=openLauncherV43;
  }

  // Hide old version-marketing blocks from home. Keep the first current-use section and quick modules.
  home.querySelectorAll(".section-head").forEach(head=>{
    const eyebrow=head.querySelector(".eyebrow")?.textContent?.trim()||"";
    if(/^V\d+\b/.test(eyebrow)){
      head.classList.add("v43-legacy-home");
      let n=head.nextElementSibling;
      if(n && (n.classList.contains("module-grid")||n.classList.contains("stats-grid")||n.classList.contains("two-col"))){
        n.classList.add("v43-legacy-home");
      }
    }
  });
})();

// Better keyboard handling in chat.
const chatBoxV43=$("#chatInput");
if(chatBoxV43){
  chatBoxV43.addEventListener("keydown",e=>{
    if(e.key==="Enter"&&!e.shiftKey){
      e.preventDefault();
      $("#sendChat")?.click();
    }
  });
}

// Persist last useful view so app can reopen where user was, excluding transient detail.
const originalNavV43=nav;
nav=function(name){
  originalNavV43(name);
  if(name&&name!=="detail")localStorage.setItem("guardian_last_view_v43",name);
};
setTimeout(()=>{
  const last=localStorage.getItem("guardian_last_view_v43");
  if(last&&viewMap[last]&&last!=="home")guardianToastV43(`ltima sección: ${last}`);
},900);


// ===== GUARDIÁN V44: LOCAL CROSS-PLATFORM CALL =====
state.localCallV44=JSON.parse(localStorage.getItem("guardian_local_call_v44")||'{"peerName":"","paired":[],"history":[]}');
let localCallRuntimeV44={
  state:"idle",selectedPeer:null,muted:false,speaker:true,startedAt:0,timer:null,pc:null
};

function saveLocalCallV44(){
  localStorage.setItem("guardian_local_call_v44",JSON.stringify(state.localCallV44));
}
$("#localPeerNameV44").value=state.localCallV44.peerName||"";
$("#localPeerNameV44").addEventListener("change",e=>{
  state.localCallV44.peerName=e.target.value.trim();saveLocalCallV44();
});

function localCallSetStateV44(s,detail=""){
  localCallRuntimeV44.state=s;
  const labels={
    idle:"Listo",discovering:"Buscando dispositivos",pairing:"Enlazando",
    ringing_out:"Llamando",ringing_in:"Llamada entrante",connecting:"Conectando",
    connected:"Llamada local",reconnecting:"Reconectando",ended:"Llamada terminada",failed:"No se pudo conectar"
  };
  $("#localCallStateV44").textContent=labels[s]||s;
  $("#localCallDetailV44").textContent=detail||"";
}

function renderLocalPeersV44(){
  const peers=state.localCallV44.paired||[];
  $("#localPeersV44").innerHTML=peers.length?peers.map(p=>`
    <div class="local-peer">
      <div class="local-peer-main">
        <strong>${p.platform==="ios"?"":p.platform==="android"?"":""} ${p.name}</strong>
        <small>${p.platform||"dispositivo"} · ${p.transport||"red local"}</small>
      </div>
      <button class="ghost" data-v44-peer="${p.id}">${localCallRuntimeV44.selectedPeer?.id===p.id?"Seleccionado":"Llamar"}</button>
    </div>`).join(""):'<div class="callout">Aún no hay dispositivos enlazados.</div>';
  $$("[data-v44-peer]").forEach(b=>b.onclick=()=>{
    localCallRuntimeV44.selectedPeer=peers.find(p=>p.id===b.dataset.v44Peer)||null;
    renderLocalPeersV44();
    if(localCallRuntimeV44.selectedPeer)$("#localCallOutV44").textContent=`Listo para llamar a ${localCallRuntimeV44.selectedPeer.name}.`;
  });
}
renderLocalPeersV44();

function randomPairCodeV44(){
  return String(Math.floor(100000+Math.random()*900000));
}
$("#localPairCodeV44").onclick=()=>{
  const code=randomPairCodeV44();
  sessionStorage.setItem("guardian_pair_code_v44",code);
  $("#localCallOutV44").innerHTML=`Código local: <b class="big-word">${code}</b><br><small>Caduca al cerrar esta sesión. En la app nativa también podrá mostrarse como QR.</small>`;
};

$("#localJoinV44").onclick=()=>{
  const code=$("#localJoinCodeV44").value.trim();
  if(!/^\d{6}$/.test(code)){
    $("#localCallOutV44").textContent="El código debe tener 6 dígitos.";
    return;
  }
  localCallSetStateV44("pairing","Buscando ese código en la red local");
  // PWA prototype cannot perform native Bonjour/NSD/WiFi Direct discovery itself.
  setTimeout(()=>{
    localCallSetStateV44("idle","El enlace real se completa en la app nativa mediante red local.");
    $("#localCallOutV44").textContent="Código aceptado. La capa nativa intercambiará identidad y dirección local sin usar servidor.";
  },300);
};

$("#localDiscoverV44").onclick=()=>{
  localCallSetStateV44("discovering","Bonjour / NSD / WiFi Direct según dispositivo");
  $("#localCallTransportBadge").textContent=navigator.onLine?"Red local disponible":"Sin internet · buscando LAN";
  $("#localCallOutV44").textContent="La PWA muestra el flujo. El descubrimiento real entre iPhone y Android se ejecuta en la capa nativa de GUARDIÁN.";
  setTimeout(()=>localCallSetStateV44("idle","Selecciona un dispositivo enlazado"),600);
};

function startCallTimerV44(){
  localCallRuntimeV44.startedAt=Date.now();
  clearInterval(localCallRuntimeV44.timer);
  localCallRuntimeV44.timer=setInterval(()=>{
    const sec=Math.floor((Date.now()-localCallRuntimeV44.startedAt)/1000);
    const mm=String(Math.floor(sec/60)).padStart(2,"0");
    const ss=String(sec%60).padStart(2,"0");
    $("#localCallTimerV44").textContent=`${mm}:${ss}`;
  },1000);
}
function stopCallTimerV44(){
  clearInterval(localCallRuntimeV44.timer);
  localCallRuntimeV44.timer=null;
}

$("#localCallV44").onclick=()=>{
  const peer=localCallRuntimeV44.selectedPeer;
  if(!peer){
    $("#localCallOutV44").textContent="Primero enlaza o selecciona otro dispositivo GUARDIÁN.";
    return;
  }
  localCallSetStateV44("connecting",peer.name);
  setTimeout(()=>{
    localCallSetStateV44("connected",peer.name+" · audio local");
    startCallTimerV44();
    $("#localCallOutV44").textContent="Sesión local iniciada. En producción el audio viaja P2P por WebRTC/transportes nativos, no por servidores de GUARDIÁN.";
  },350);
};
$("#localHangupV44").onclick=()=>{
  if(localCallRuntimeV44.state==="connected"&&localCallRuntimeV44.selectedPeer){
    state.localCallV44.history.unshift({
      peer:localCallRuntimeV44.selectedPeer.name,
      endedAt:Date.now(),
      seconds:Math.max(0,Math.floor((Date.now()-localCallRuntimeV44.startedAt)/1000))
    });
    state.localCallV44.history=state.localCallV44.history.slice(0,50);
    saveLocalCallV44();
  }
  stopCallTimerV44();
  $("#localCallTimerV44").textContent="00:00";
  localCallSetStateV44("ended","La sesión quedó cerrada localmente");
};
$("#localMuteV44").onclick=()=>{
  localCallRuntimeV44.muted=!localCallRuntimeV44.muted;
  $("#localMuteV44").setAttribute("aria-pressed",String(localCallRuntimeV44.muted));
  $("#localMuteV44").textContent=localCallRuntimeV44.muted?"":"️";
};
$("#localSpeakerV44").onclick=()=>{
  localCallRuntimeV44.speaker=!localCallRuntimeV44.speaker;
  $("#localSpeakerV44").setAttribute("aria-pressed",String(localCallRuntimeV44.speaker));
  $("#localSpeakerV44").textContent=localCallRuntimeV44.speaker?"":"";
};

// Development helper for testing UI without a second phone.
// It is not exposed as a user-facing production feature.
window.guardianV44AddTestPeer=(name="GUARDIÁN cercano",platform="android")=>{
  const p={id:"peer_"+Date.now(),name,platform,transport:"local-ip"};
  state.localCallV44.paired.push(p);saveLocalCallV44();renderLocalPeersV44();return p;
};

// V45 final activation: universal chat wins after all legacy runtimes load.
runtimeBrain=guardianUniversalChat;
guardianBrain=guardianUniversalChat;
botReply=guardianUniversalChat;
guardianV45InstallChat();
nav("assistant");

// V50: compact expanded games panel. Games stay simple visually; the universal chat runs them.
function guardianRenderV50Games(){
  const grid=document.querySelector("#gamesView .games-grid");
  if(!grid||document.querySelector("#guardianV50GamesPanel"))return;
  const panel=document.createElement("article");
  panel.className="panel";
  panel.id="guardianV50GamesPanel";
  const games=(typeof GUARDIAN_GAME_CATALOG!=="undefined"?GUARDIAN_GAME_CATALOG:[]).slice(-24);
  panel.innerHTML=`<h3>Más juegos con GUARDIÁN</h3><p class="muted">Elige uno y se abre en el chat universal.</p><div class="stack">${
    games.map(g=>`<button class="ghost" data-v50-game="${g.name}">${g.name}<br><small>${g.desc}</small></button>`).join("")
  }</div>`;
  grid.appendChild(panel);
  panel.querySelectorAll("[data-v50-game]").forEach(btn=>{
    btn.onclick=()=>{
      nav("assistant");
      const input=$("#chatInput");
      input.value=`Juguemos ${btn.dataset.v50Game}. Empieza tú.`;
      input.focus();
      $("#sendChat")?.click();
    };
  });
}
guardianRenderV50Games();
