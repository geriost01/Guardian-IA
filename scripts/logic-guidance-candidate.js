export const logicGuidance = " Interpret informal Spanish in context: when requesting response length, cortico or cortica means brief, not cutting.";
export const guidanceFor = messages => /\bcortic[oa]\b/i.test(messages.at(-1)?.content || '') ? logicGuidance : '';
