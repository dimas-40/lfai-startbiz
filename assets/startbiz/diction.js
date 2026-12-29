// The bridge uses six bounded values at 30 Hz. Estimate syllable positions on
// voiced time, keeping real pauses and looking ahead for lip closures.
export function articulation(buffer,text){
  const samples=buffer.getChannelData(0),hop=buffer.sampleRate/30;
  const levels=[],rows=[],syllables=[];
  for(const ch of text){
    const c=ch.charCodeAt(0)-0xac00;
    if(c<0||c>11171)continue;
    const vowel=Math.floor(c/28)%21,initial=Math.floor(c/588),end=c%28;
    syllables.push({round:vowel>=8&&vowel<=17,wide:[1,3,5,7,20].includes(vowel),
      open:[0,2,4,6].includes(vowel),press:[6,7,8,17].includes(initial),seal:[16,17,26].includes(end)});
  }
  for(let i=0;i<buffer.duration*30;i++){
    const a=Math.floor(i*hop),z=Math.min(samples.length,Math.floor((i+1)*hop));
    let energy=0;
    for(let j=a;j<z;j++)energy+=samples[j]*samples[j];
    levels.push(Math.sqrt(energy/Math.max(1,z-a)));
  }
  const sorted=[...levels].sort((a,b)=>a-b);
  const ref=Math.max(.04,sorted[Math.floor(.92*levels.length)]||0);
  const weight=levels.map(v=>Math.min(1,Math.max(0,(v/ref-.035)*5)));
  const sum=weight.reduce((a,b)=>a+b,0)||1;
  let at=0,prev=0;
  const frac=n=>Math.round(Math.min(1,Math.max(0,n))*1000)/1000;
  for(let i=0;i<levels.length;i++){
    const pos=(at+.55*weight[i])*syllables.length/sum;
    const letter=syllables[Math.floor(pos)]||{};
    const part=pos%1;
    const press=Math.max(letter.press?1-part*3:0,letter.seal?(part-.74)*3.7:0);
    const power=Math.min(1,Math.max(0,(levels[i]*.8+(levels[i+1]||0)*.2)/ref-.025));
    const amp=prev=.34*prev+.66*Math.sqrt(power);
    const gap=amp*(1-.94*press);
    rows.push([gap*(letter.open?.38:letter.wide?.21:.29),letter.round?.27*gap:0,
      letter.wide?.17*gap:0,.18*press*amp,letter.round?0:.048*gap,.055*amp].map(frac));
    at+=weight[i];
  }
  rows.push([0,0,0,0,0,0]);
  return rows;
}
