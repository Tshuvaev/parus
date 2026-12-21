// Keep short Russian words with the next word, including newly rendered cards.
// Only change display text. Form values, catalog records and copied requests stay intact.
(() => {
  function keepTogether(text) {
    return text.replace(/(?<![^\s(«„“])(?:в|во|на|над|надо|с|со|о|об|обо|от|ото|до|за|для|из|из-за|из-под|к|ко|у|по|под|подо|без|при|про|через|перед|между|и|или|а|но|не|ни|да|что)[ \t]+(?=\S)/giu,word=>word.trimEnd()+"\u00a0");
  }
  function format(node) {
    if (!node.parentElement || node.parentElement.closest("script,style,textarea,select,pre,code,svg,[contenteditable],.inbox-comment")) return;
    const output=keepTogether(node.data);
    if(output!==node.data) node.data=output;
  }
  function visit(root) {
    if(root.nodeType===Node.TEXT_NODE) return format(root);
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()) format(walker.currentNode);
  }
  visit(document.body);
  new MutationObserver(changes=>{
    for(const change of changes) for(const node of change.addedNodes) visit(node);
  }).observe(document.body,{childList:true,subtree:true});
})();
