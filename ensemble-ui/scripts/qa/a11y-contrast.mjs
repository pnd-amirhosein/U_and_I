// WCAG sRGB relative luminance. The page sampler resolves simple solid
// background stacks and alpha before this calculation; no guess for images.
export function contrastRatio(a,b){
  const luminance=rgb=>{
    if(!Array.isArray(rgb)||rgb.length!==3||rgb.some(x=>!Number.isFinite(x)||x<0||x>255))throw Error('Invalid sRGB color');
    const linear=rgb.map(x=>{const c=x/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
    return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];
  };
  const [lo,hi]=[luminance(a),luminance(b)].sort((x,y)=>x-y);return (hi+.05)/(lo+.05);
}
export function textContrast(sample){
  if(!Number.isFinite(sample.fontSize)||sample.fontSize<=0||!Number.isFinite(sample.fontWeight)||sample.fontWeight<=0)throw Error('Invalid text metrics');
  const minimum=sample.fontSize>=24||(sample.fontSize>=18.6666666667&&sample.fontWeight>=700)?3:4.5;
  const ratio=contrastRatio(sample.foreground,sample.background);return {...sample,ratio,minimum,passed:ratio>=minimum};
}
