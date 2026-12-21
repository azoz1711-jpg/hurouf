const test=require('node:test');
const assert=require('node:assert/strict');
const {winPath}=require('./server');

function board(owned=[]){const cells=Array.from({length:25},()=>({o:0}));for(const [team,r,c]of owned)cells[r*5+c].o=team;return{cells}}

test('orange wins on a valid top-to-bottom staggered path',()=>{
  const r=board([[1,0,2],[1,1,1],[1,2,1],[1,3,0],[1,4,0]]);
  assert.deepEqual(new Set(winPath(r,1)),new Set([2,6,11,15,20]));
});

test('a disconnected diagonal does not create an orange win',()=>{
  const r=board([[1,0,2],[1,1,3],[1,2,3],[1,3,3],[1,4,3]]);
  assert.equal(winPath(r,1),null);
});

test('green wins horizontally through neighboring cells',()=>{
  const r=board([[2,2,0],[2,2,1],[2,2,2],[2,2,3],[2,2,4]]);
  assert.ok(winPath(r,2));
});

test('a broken orange route does not count as a win',()=>{
  const r=board([[1,0,2],[1,1,1],[1,3,0],[1,4,0]]);
  assert.equal(winPath(r,1),null);
});
