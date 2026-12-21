const test=require('node:test');
const assert=require('node:assert/strict');
const {winPath}=require('./server');

function board(owned=[]){const cells=Array.from({length:25},()=>({o:0}));for(const [team,r,c]of owned)cells[r*5+c].o=team;return{cells}}

test('orange wins on the right-to-left staggered path shown in the reported game',()=>{
  const r=board([[1,0,2],[1,1,3],[1,2,2],[1,3,2],[1,4,2]]);
  assert.deepEqual(new Set(winPath(r,1)),new Set([2,8,12,17,22]));
});

test('green wins across the board through staggered neighboring cells',()=>{
  const r=board([[2,0,4],[2,1,4],[2,1,3],[2,1,2],[2,1,1],[2,1,0]]);
  assert.ok(winPath(r,2));
});

test('a broken orange route does not count as a win',()=>{
  const r=board([[1,0,2],[1,1,3],[1,3,2],[1,4,2]]);
  assert.equal(winPath(r,1),null);
});
