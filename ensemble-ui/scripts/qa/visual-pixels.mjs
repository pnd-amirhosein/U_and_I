import {visualTolerance} from './visual-plan.mjs';
export function comparePixels(a,b,width,height){
  const pixels=width*height;
  if(!Number.isSafeInteger(pixels)||width<=0||height<=0||a.length!==pixels*4||b.length!==a.length)throw Error('Pixel dimensions differ');
  let changed=0,total=0,maxDelta=0;const diff=new Uint8ClampedArray(a.length);
  for(let i=0;i<a.length;i+=4){
    let peak=0;
    for(let j=0;j<4;j++){const d=Math.abs(a[i+j]-b[i+j]);total+=d;peak=Math.max(peak,d);}
    maxDelta=Math.max(maxDelta,peak);
    if(peak>visualTolerance.channelDelta){changed++;diff[i]=255;diff[i+1]=0;diff[i+2]=60;}
    else{const gray=Math.round((a[i]+a[i+1]+a[i+2])/3*.3+175);diff[i]=diff[i+1]=diff[i+2]=gray;}
    diff[i+3]=255;
  }
  const changedFraction=changed/pixels,meanDelta=total/a.length;
  return {metrics:{width,height,pixels,changed,changedFraction,meanDelta,maxDelta,passed:changedFraction<=visualTolerance.maxChangedFraction&&meanDelta<=visualTolerance.maxMeanDelta},diff};
}
// Runs in the selected browser with two lossless screenshots. Detached canvases
// do not alter fixture layout. The same browser decodes both PNGs.
export async function compareImages(first,second,width,height){
  const decode=async base64=>{
    const image=new Image();image.src=`data:image/png;base64,${base64}`;await image.decode();
    if(image.naturalWidth!==width||image.naturalHeight!==height)throw Error('Screenshot dimensions differ from viewport');
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
    return ctx.getImageData(0,0,width,height).data;
  };
  const {metrics,diff}=comparePixels(await decode(first),await decode(second),width,height);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  canvas.getContext('2d').putImageData(new ImageData(diff,width,height),0,0);
  return {metrics,diff:metrics.changed||!metrics.passed?canvas.toDataURL('image/png').split(',')[1]:null};
}
