// Deterministic fixtures shared by source and browser benchmarks. Dataset creation
// deliberately happens outside measured operations.
export const datasetSizes = [100, 1000, 5000];
export function makeOptions(count) {
  return Array.from({length:count},(_,i)=>({id:i,label:`Item ${String(i).padStart(5,'0')}${i%10===0?' target':''}`}));
}
export function makeEvents(count) {
  return Array.from({length:count},(_,i)=>{
    const startDate=new Date(2024,1,1+i%28,8+Math.floor(i/28)%12,i%60);
    return {title:`Event ${i}`,startDate,dueDate:new Date(+startDate+45*60000)};
  });
}
export function makeTree(count) {
  const roots=[];
  for(let i=0;i<count;i++) {
    const row={Title:`Node ${i}`,id:String(i)};
    if(i%10===0) {row.Children=[];roots.push(row);}
    else roots.at(-1).Children.push(row);
  }
  return roots;
}
