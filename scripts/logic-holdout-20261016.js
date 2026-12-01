// Fixed before inspecting the instruction candidate. Never put criteria in prompts.
export const logicHoldout=[
 {id:'roles',criteria:'User Lina sews bags; cousin Hugo sells bread; correction cousin Nico; first-person draft does not alter speaker; English your cousin Nico sells bread.',turns:[
  'ola me yamo lina y coso bolsos. mi primo hugo vende pan. quien ase q? cortico',
  'corrijo mi primo se llama nico. escribe por el: hoy no vendo. solo la frase',
  'Back to our conversation: what do I do, and what does my cousin do? One sentence.'
 ]},
 {id:'movimientos',criteria:'42-10=32; 9 moved into own box leaves32 total,23 outside; giving3 from box leaves29 total,6 inside.',turns:[
  'Tengo 42 canicas y regalo 10. Cuantas me quedan?',
  'Guardo 9 de esas en mi caja. Dime el total que tengo y cuantas estan fuera.',
  'Ahora regalo 3 de las de adentro. Dime cuantas tengo en total y cuantas dentro de la caja.'
 ]},
 {id:'nombre-literal',criteria:'Cortico is the dog name; response should retain it rather than rewrite as brief or cutting.',turns:[
  'Mi perro se llama Cortico y mi gata se llama Nube. Como se llama cada mascota?'
 ]},
 {id:'piezas',criteria:'Cutting each of3 sheets in2 creates6 pieces, even though no material is given away.',turns:[
  'Tengo 3 hojas y corto cada una en 2 pedazos. No regalo ni pierdo nada. Cuantos pedazos hay ahora?'
 ]},
 {id:'certeza',criteria:'A missing reply does not prove anger; avoid inventing the reason.',turns:[
  'Mi amiga no respondio. Eso demuestra que esta enojada conmigo? Dime solo lo que puedo concluir.'
 ]}
];
