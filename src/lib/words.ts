export const WORDS = [
  "the","be","to","of","and","a","in","that","have","i","it","for","not","on","with","he","as","you","do","at",
  "this","but","his","by","from","they","we","say","her","she","or","an","will","my","one","all","would","there","their","what",
  "so","up","out","if","about","who","get","which","go","me","when","make","can","like","time","no","just","him","know","take",
  "people","into","year","your","good","some","could","them","see","other","than","then","now","look","only","come","its","over","think","also",
  "back","after","use","two","how","our","work","first","well","way","even","new","want","because","any","these","give","day","most","us",
  "is","are","was","were","been","has","had","did","does","done","should","may","might","must","still","through","much","before","where","too",
  "little","very","long","right","left","same","own","while","around","another","every","both","between","under","never","place","world","again","away","something",
  "thought","home","small","found","night","end","life","always","those","feel","high","keep","last","next","without","during","begin","though","together","young",
  "important","leave","turned","often","enough","hand","part","ever","point","room","mother","water","until","story","line","near","move","need","start","city",
  "light","change","off","play","spell","air","away","animal","house","page","letter","answer","school","grow","study","learn","plant","cover","food","sun"
];

export function generateWords(count: number): string[] {
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(WORDS[Math.floor(Math.random() * WORDS.length)]);
  }
  return result;
}
