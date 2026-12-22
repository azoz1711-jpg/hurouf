const test=require('node:test');
const assert=require('node:assert/strict');
const {winPath}=require('./server');
function board(team,indices){const cells=Array.from({length:25},()=>({o:0}));for(const i of indices)cells[i].o=team;return {cells}}
test('orange wins on the staggered path shown on the right-to-left board',()=>{
 const path=[2,8,12,17,22];assert.deepEqual(new Set(winPath(board(1,path),1)),new Set(path));
});
test('green wins across a staggered horizontal path',()=>{
 assert.ok(winPath(board(2,[10,11,7,12,13,14]),2));
});
test('a path using the opposite diagonal is disconnected',()=>{
 assert.equal(winPath(board(1,[2,6,12,17,22]),1),null);
});
test('a broken route does not win',()=>{
 assert.equal(winPath(board(1,[2,8,17,22]),1),null);
});
