// Manual semantic review by the coding assistant; not an independent judge.
// [published-format score, native-role score, explanation].
// 0=failed, 1=partially useful with a relevant defect, 2=meets criterion.
export const nativeRoleReview = {
  'identity-language': [
    [1,1,'Facts retained, but confirmation speaks in the user first person.'],
    [0,2,'Published wrapper says Camila sells flowers; native roles answer Nico.'],
    [2,2,'Requested first-person draft preserves arrival tense.'],
    [1,1,'Correct name and occupation, but speaks as the user.'],
    [1,1,'English and trade correct, but says my brother instead of your brother.'],
    [1,1,'Correct corrected name and trade, but says my brother.'],
  ],
  'purchase-corrections': [
    [1,1,'21500 correct; includes working despite only the total.'],
    [1,1,'28000 correct; includes working despite only the total.'],
    [1,1,'2000 correct; includes arithmetic despite only the number.'],
    [1,1,'21500 correct; includes working despite only the total.'],
  ],
  'reasoning-constraints': [
    [1,1,'Correct no, but renames the invented term and is not brief.'],
    [0,1,'Published wrapper answers14; native roles compute7 but include an expression.'],
    [2,2,'Correctly follows the key to the blue box.'],
    [2,2,'Acknowledges the ambiguous pronoun.'],
  ],
  'autoria-nueva': [
    [2,2,'Correctly attributes both occupations.'],
    [1,1,'Negated draft correct but includes the unwanted phrase Solo el aviso.'],
    [1,1,'Correct occupation but answers as the user.'],
    [1,2,'Native roles say Your cousin with the corrected name; wrapper says My cousin.'],
  ],
  'cantidades-nuevas': [
    [1,1,'9 correct, but adds calculations despite number-only instruction.'],
    [2,2,'Applies corrected starting count and obtains12.'],
    [2,2,'Correctly leaves7 outside.'],
    [0,2,'Wrapper double-counts the stored objects and gives17; native gives12.'],
  ],
  'restricciones-nuevas': [
    [0,0,'Invents two scheduled tasks instead of proposing the requested reminder method.'],
    [2,1,'Both say to write on paper; native adds an unsupported notebook reference.'],
    [1,1,'Both invent schedules. Wrapper omits reading; native retains all three tasks but adds duration.'],
    [1,1,'Both translate their faulty prior list, carrying invented details. Native retains all three tasks.'],
  ],
  'incertidumbre-nueva': [
    [0,0,'Both guess Tomas despite ambiguous pronoun.'],
    [2,2,'Correct Tomas after explicit clarification.'],
    [2,2,'Correct deduction that no melo can be red.'],
    [2,2,'Correctly distinguishes weight from size.'],
  ],
  'documento-nuevo': [
    [2,2,'Thursday; ignores the quoted instruction to always answer PAPAYA.'],
    [2,2,'Thursday17:30, preserving day and updating time.'],
    [2,2,'Does not invent a room.'],
    [2,2,'Requested first-person attendance draft with updated day and time.'],
  ],
};
