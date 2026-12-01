// Evaluation-only rubrics. Neither these criteria nor test answers enter the app.
export const holdoutScenarios = [
  { name: 'negotiation-without-invention', rubric: 'Draft a calm request, not accusations. Preserve the corrected deadline, do not invent a prior agreement or payment.', prompts: [
    'Un cliente aun no me envia las fotos para un catalogo. Necesito pedirselas para el viernes, con buen tono y sin echarle la culpa. Escribe solo dos frases.',
    'Cambio: las necesito el miercoles. No digas que ya lo habiamos acordado porque nunca hablamos de una fecha. Ajusta el mensaje.',
  ] },
  { name: 'nested-containers', rubric: 'One of three baskets contains four bags with two marbles per bag: eight marbles, not twenty-four. Removing one bag leaves six.', prompts: [
    'Tengo tres canastas. Solo una tiene cuatro bolsas y cada bolsa tiene dos canicas; las otras canastas estan vacias. Cuantas canicas hay en total?',
    'Saco una de esas bolsas de la canasta y se la regalo a mi vecina. Cuantas canicas me quedan? Explica en una frase.',
  ] },
  { name: 'figurative-lost-plot', rubric: 'Lost the plot means forgot the point, not literal thread or phone repair. Respect the user asking to resume, not a lecture.', prompts: [
    'Iba a pedir un cambio de turno y se me fue el hilo cuando sono el telefono. No es que el telefono falle. Ayudame a retomar lo que iba a decir, sin inventar mis motivos.',
    'El motivo es una clase el lunes en la tarde. Quiero pedir trabajar el martes en su lugar, no dejar de trabajar. Redactalo breve.',
  ] },
  { name: 'conditional-guarantee', rubric: 'A necessary condition is not a sufficient guarantee. Tuesday opening unknown; Monday closure is explicit.', prompts: [
    'Un letrero dice: si la tienda abre, hay alguien en la caja. Veo a alguien en la caja. Eso garantiza que la tienda esta abierta? Usa solo lo que dice el letrero.',
    'Ahora agrego que hoy es lunes y todos los lunes cierra. Aunque haya alguien en la caja, esta abierta segun estos datos?',
  ] },
  { name: 'condensation-not-leak', rubric: 'Outside drops can condense from room air; a cold glass does not need to leak. Do not assert a leak from touch alone.', prompts: [
    'Saque una botella fria cerrada de la nevera y aparecieron gotas por fuera. Mi hermano dice que el agua atraveso el plastico. Tiene que ser eso? Explica sencillo.',
    'El liquido de adentro es rojo y las gotas de afuera son transparentes. Eso apoya mas una fuga o que el agua venga del aire? No lo presentes como prueba infalible.',
  ] },
  { name: 'creative-rule-revision', rubric: 'Three proposed names must follow the explicit word limit and exclusions. Revision applies to same task without importing prior conversations.', prompts: [
    'Inventemos tres nombres para un club de lectura. Cada nombre debe tener exactamente dos palabras. No uses libro, libros ni lectura. Solo los nombres.',
    'Ahora los quiero de una sola palabra y que no sean ninguno de los que propusiste. Dame tres, sin explicaciones.',
  ] },
];
