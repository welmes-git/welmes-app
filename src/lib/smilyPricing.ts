import rules from '../config/smilyPricing.json' with {type:'json'};
import type {CartItem,Product} from '../store/useStore';
export const smilyRule=(product:Pick<Product,'jan'>)=>rules.find(rule=>rule.jan===product.jan);
export const smilyUnitPrice=(reference:number,percent:number)=>Math.ceil(reference*percent/100);
export function smilyCartPricing(items:CartItem[]) {
 const base=items.reduce((sum,item)=>{const rule=smilyRule(item.product);return sum+(rule&&item.setOption?.id==='SMILY_CASE'?smilyUnitPrice(rule.referencePriceJPY,55)*rule.caseUnits*item.quantity:0);},0);
 const percent=base>=500000?50:base>=200000?52:55;
 const lines=items.map(item=>{const rule=smilyRule(item.product);const option=item.setOption;
  const price=rule&&option?.id==='SMILY_CASE'?smilyUnitPrice(rule.referencePriceJPY,percent)*rule.caseUnits:rule&&['SMILY_TEST_6','SMILY_TEST_12'].includes(option?.id??'')?smilyUnitPrice(rule.referencePriceJPY,65)*(option?.unitsPerSet??1):option?.wholesalePrice??item.product.wholesalePrice;
  return {item,price,total:price*item.quantity};});
 return {base,percent,lines,total:lines.reduce((sum,line)=>sum+line.total,0),next:base<200000?200000-base:base<500000?500000-base:0};
}
