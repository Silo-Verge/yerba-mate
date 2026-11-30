const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../popup.js'),'utf8');
const html = fs.readFileSync(path.join(__dirname,'../popup.html'),'utf8');
function setup() {
  const elements = new Map();
  for (const [,id] of html.matchAll(/id="([^"]+)"/g)) elements.set(id,{value:'',checked:false,style:{setProperty(k,v){this[k]=v}},classList:{toggle(){}},setAttribute(){},toggleAttribute(){},checkValidity(){return true}});
  Object.assign(elements.get('threshold'),{min:'5',max:'90',value:'20'});
  const ctx = vm.createContext({document:{getElementById:id=>elements.get(id),body:{classList:{toggle(){}}}},console,chrome:{storage:{local:{get:()=>new Promise(()=>{})}}}});
  vm.runInContext(source,ctx);
  return {elements,run:s=>vm.runInContext(s,ctx)};
}
test('periodic refresh preserves uncommitted slider feedback',()=>{
 const {elements,run}=setup(); const range=elements.get('threshold');
 run('batt = {level: 0.9, charging: false}');
 range.value='60'; range.oninput();
 assert.equal(elements.get('batteryStatus').textContent,'On · 60%');
 assert.match(elements.get('explanation').textContent,/at 60%/);
 run('displaySettings()');
 assert.equal(elements.get('batteryStatus').textContent,'On · 60%');
 assert.match(elements.get('explanation').textContent,/at 60%/);
 assert.equal(elements.get('percent').textContent,'60%');
 assert.equal(range.style['--range-progress'],`${55/85*100}%`);
 assert.equal(run('settings.threshold'),20);
});
test('zero custom duration and past scheduled time rejected',()=>{
 const {elements,run}=setup(); elements.get('duration').value='custom';
 for(const id of ['days','hours','minutes']) elements.get(id).value='0';
 assert.throws(()=>run('endTime()'),/positive duration/);
 elements.get('duration').value='until'; elements.get('date').value='2000-01-01'; elements.get('time').value='00:00';
 assert.throws(()=>run('endTime()'),/future date/);
});
test('battery status is not overridden by an aria-label',()=>{
 assert.doesNotMatch(html,/<button[^>]*id="batteryNote"[^>]*aria-label/);
 assert.match(html,/id="batteryStatus"/);
});
