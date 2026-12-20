import http from 'k6/http';
import { check, sleep } from 'k6';
// Read-only, loopback staging only; no booking/API load or real data mutation.
export const options={stages:[{duration:'15s',target:5},{duration:'30s',target:20},{duration:'15s',target:0}],thresholds:{http_req_failed:['rate<0.01'],http_req_duration:['p(95)<300']}};
export default function(){const r=http.get('http://127.0.0.1:5000/api/community/posts?limit=12');check(r,{'feed HTTP 200':x=>x.status===200,'bounded feed':x=>{try{return x.json('data.items').length<=12;}catch{return false;}}});sleep(1);}
