const { httpError } = require('./httpError');
const cards = Object.freeze({'4111111111111111':'success','4000000000000002':'declined','4000000000009995':'insufficient_funds'});
function simulate(body={}, now=new Date()) {
  const invalid=()=>httpError(400,'Use only the documented simulation test credentials.','INVALID_TEST_CARD');
  if(typeof body.cardNumber!=='string'||body.cardNumber.length>24) throw invalid();
  const number=body.cardNumber.replace(/ /g,'');
  if(!Object.hasOwn(cards,number)||(typeof body.cardholder!=='string'||body.cardholder.trim()!=='TABIBI GO TEST')||body.cvv!=='123') throw invalid();
  const match=typeof body.expiry==='string'&&/^(0[1-9]|1[0-2])\/(\d{2})$/.exec(body.expiry);
  if(!match) throw httpError(400,'Invalid expiration date.','INVALID_EXPIRY');
  const expiry=new Date(Date.UTC(2000+Number(match[2]),Number(match[1]),1));
  if(now>=expiry) return 'expired_card';
  if(body.expiry!=='12/30') throw invalid();
  return cards[number];
}
function allocation(amount,rate){
  if(!Number.isSafeInteger(amount)||amount<=0||typeof rate!=='number'||!Number.isFinite(rate)||rate<0||rate>1) throw httpError(409,'Invalid financial configuration.','FINANCE_CONFIGURATION');
  const basis=Math.round(rate*10000);
  if(Math.abs(rate-basis/10000)>1e-10) throw httpError(409,'Commission precision exceeds two decimal percentage places.','FINANCE_CONFIGURATION');
  const commission=Number((BigInt(amount)*BigInt(basis)+5000n)/10000n);
  return {amount,commission,net:amount-commission,rate};
}
function toMinor(value){
  const match=typeof value==='number'&&/^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
  if(!match)throw httpError(409,'Invalid booking amount.','FINANCE_CONFIGURATION');
  const minor=Number(BigInt(match[1])*100n+BigInt((match[2]||'').padEnd(2,'0')||'0'));
  if(!Number.isSafeInteger(minor)||minor<=0)throw httpError(409,'Invalid booking amount.','FINANCE_CONFIGURATION');return minor;
}
module.exports={simulate,allocation,toMinor};
