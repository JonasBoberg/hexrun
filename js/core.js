"use strict";
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* =========================================================================
   HEXRUN — turn-based hex roguelite
   Unit art is loaded from the local champion_sprites and enemy_sprites folders.
   ========================================================================= */

// ----- SPRITES -----
// Glyph badges distinguish classes while each archetype uses its own portrait.
const SPRITE_PATHS = {
  Ranger:'champion_sprites/Ranger_ingame.png',
  Medic:'champion_sprites/Medic_ingame.png',
  Elephant:'champion_sprites/Elephant_ingame.png',
  Runner:'champion_sprites/Hamstronaut_ingame.png',
  Magician:'champion_sprites/Magician_ingame.png',
  Riftling:'champion_sprites/Riftling_ingame.png',
  Assassin:'champion_sprites/Assassin_ingame.png',
  'Water Guardian':'champion_sprites/Water_Guardian_ingame.png',
  Fox:'champion_sprites/Fox_ingame.png',
  grunt:'enemy_sprites/Spider_ingame.png',
  hound:'enemy_sprites/Hound_ingame.png',
  brute:'enemy_sprites/Brute_ingame.png',
  warden:'enemy_sprites/Brute_ingame.png',
  archer:'enemy_sprites/Archer_ingame.png',
  bob:'enemy_sprites/Bob_ingame.png',
  snake:'enemy_sprites/Snake_ingame.png',
};
const SPRITE_BOUNDS = {
  'champion_sprites/Ranger_ingame.png':[0,12,507,591],
  'champion_sprites/Medic_ingame.png':[0,0,528,541],
  'champion_sprites/Elephant_ingame.png':[2,14,851,814],
  'champion_sprites/Hamstronaut_ingame.png':[32,2,729,890],
  'champion_sprites/Magician_ingame.png':[0,0,471,650],
  'champion_sprites/Riftling_ingame.png':[0,2,503,485],
  'champion_sprites/Assassin_ingame.png':[4,5,551,481],
  'champion_sprites/Water_Guardian_ingame.png':[3,9,1019,1067],
  'champion_sprites/Fox_ingame.png':[3,0,546,479],
  'enemy_sprites/Spider_ingame.png':[136,128,880,896],
  'enemy_sprites/Hound_ingame.png':[0,7,461,520],
  'enemy_sprites/Brute_ingame.png':[0,0,487,570],
  'enemy_sprites/Archer_ingame.png':[0,0,506,579],
  'enemy_sprites/Bob_ingame.png':[60,27,873,761],
  'enemy_sprites/Snake_ingame.png':[2,0,582,469],
};
const SPRITES = {};
const spriteTypesByPath=new Map();
for(const [type,path] of Object.entries(SPRITE_PATHS)){
  if(!spriteTypesByPath.has(path)) spriteTypesByPath.set(path,[]);
  spriteTypesByPath.get(path).push(type);
}
for(const [path,types] of spriteTypesByPath){
  const image=new Image();
  image.onload=()=>{ for(const type of types) SPRITES[type]=image; };
  image.onerror=()=>console.error('Unable to load sprite: '+path);
  image.src=path;
}

// ================= HEX MATH (pointy-top, axial) =================
const SQRT3 = Math.sqrt(3);
let HEX_SIZE = 36;
const HEX_DIRS = [[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
// Each offset is a two-hex jump along one of the even-hour directions.
const MAGICIAN_MOVE_DIRS = [[1,-2],[2,-1],[1,1],[-1,2],[-2,1],[-1,-1]];
const key = h => h.q+","+h.r;
function hexNeighbor(h, dir){ return {q:h.q+HEX_DIRS[dir][0], r:h.r+HEX_DIRS[dir][1]}; }
function hexDistance(a,b){ return (Math.abs(a.q-b.q)+Math.abs(a.q+a.r-b.q-b.r)+Math.abs(a.r-b.r))/2; }
function hexToPixel(h, size=HEX_SIZE){ return {x: size*SQRT3*(h.q+h.r/2), y: size*1.5*h.r}; }
function pixelToHex(x,y,size=HEX_SIZE){
  const q=(SQRT3/3*x - 1/3*y)/size, r=(2/3*y)/size;
  return hexRound(q,r);
}
function hexRound(qf,rf){
  const sf=-qf-rf;
  let rq=Math.round(qf), rr=Math.round(rf), rs=Math.round(sf);
  const dq=Math.abs(rq-qf), dr=Math.abs(rr-rf), ds=Math.abs(rs-sf);
  if(dq>=dr&&dq>=ds) rq=-rr-rs; else if(dr>=ds) rr=-rq-rs;
  return {q:rq,r:rr};
}
function hexLineBetween(a,b){
  const N=hexDistance(a,b); const out=[];
  for(let i=0;i<=N;i++){ const t=N? i/N:0;
    out.push(hexRound(a.q+(b.q-a.q)*t, a.r+(b.r-a.r)*t)); }
  return out;
}
function lineFrom(start, dir, range){
  const out=[]; let cur=start;
  for(let i=0;i<range;i++){ cur=hexNeighbor(cur,dir); const k=key(cur);
    if(!MAP.has(k)) break;
    const terrain=MAP.get(k).terrain;
    if(terrain==='mountain'||terrain==='water') break;
    out.push({...cur}); }
  return out;
}
function directionBetween(a,b){
  for(let d=0;d<6;d++){ const n=hexNeighbor(a,d); if(n.q===b.q&&n.r===b.r) return d; }
  return -1;
}
function offsetToAxial(col,row){ // pointy-top, odd-r
  return {q: col - ((row-(row&1))>>1), r: row};
}

// ================= MAP =================
const MAP = new Map();       // "q,r" -> {q,r,col,row,type,terrain}
const WORLD_DEFS = {
  verdant:{
    id:'verdant', name:'Verdant Wilds', cols:8, rows:10, mountains:3, water:5,
    playerSpawns:[[3,9],[4,9]],
    enemySpawns:[[3,0],[4,0]],
    enemyExtra:[[2,0],[5,0],[3,1],[4,1],[2,1],[5,1],[3,2],[4,2]],
  },
};
let currentWorld=WORLD_DEFS.verdant;
let lastTerrainLayout='';
let PLAYER_SPAWNS=[], ENEMY_SPAWNS=[]; // axial hexes, filled by buildMap

function buildMap(level=1){
  currentWorld=WORLD_DEFS.verdant;
  MAP.clear();
  const candidates=[];
  const reserved=new Set([
    ...currentWorld.playerSpawns,
    ...currentWorld.enemySpawns,
    ...currentWorld.enemyExtra,
    [0,9],[0,8],[1,9],[6,9],[7,8],
  ].map(([col,row])=>col+','+row));
  for(let row=0;row<currentWorld.rows;row++){
    for(let col=0;col<currentWorld.cols;col++){
      const {q,r}=offsetToAxial(col,row);
      MAP.set(key({q,r}), {q,r,col,row,type:'land',terrain:'land'});
      if(!reserved.has(col+','+row)) candidates.push({q,r,col,row});
    }
  }
  for(let i=candidates.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [candidates[i],candidates[j]]=[candidates[j],candidates[i]];
  }
  const mountains=candidates.slice(0,currentWorld.mountains);
  const waters=candidates.slice(currentWorld.mountains,currentWorld.mountains+currentWorld.water);
  const terrainCount=currentWorld.mountains+currentWorld.water;
  const layout=currentWorld.id+'|'+mountains.map(h=>h.col+','+h.row).sort().join(';')+'|'+waters.map(h=>h.col+','+h.row).sort().join(';');
  if(layout===lastTerrainLayout && candidates.length>terrainCount){
    mountains[0]=candidates[terrainCount];
  }
  lastTerrainLayout=currentWorld.id+'|'+mountains.map(h=>h.col+','+h.row).sort().join(';')+'|'+waters.map(h=>h.col+','+h.row).sort().join(';');
  for(const h of mountains) MAP.get(key(h)).terrain='mountain';
  for(const h of waters) MAP.get(key(h)).terrain='water';
  PLAYER_SPAWNS=currentWorld.playerSpawns.map(cr=>({...offsetToAxial(cr[0],cr[1])}));
  ENEMY_SPAWNS=currentWorld.enemySpawns.map(cr=>({...offsetToAxial(cr[0],cr[1])}));
  for(const s of PLAYER_SPAWNS){ const h=MAP.get(key(s)); if(h) h.type='pspawn'; }
  for(const s of ENEMY_SPAWNS){  const h=MAP.get(key(s)); if(h) h.type='espawn'; }
}
function terrainAt(q,r){ const h=MAP.get(key({q,r})); return h?h.terrain:null; }
function isObstacle(q,r){
  const terrain=terrainAt(q,r);
  if(terrain==='mountain'||terrain===null) return true;
  if(game&&game.doors&&!game.doorsUnlocked){
    return game.doors.some(d=>d.kind==='forward'||d.kind==='exit' ? d.hex.q===q&&d.hex.r===r : false);
  }
  return false;
}
function isWater(q,r){ return terrainAt(q,r)==='water'; }
function inMap(q,r){ return MAP.has(key({q,r})); }

// ================= UNITS =================
const UNIT_DEFS = {
  Ranger:   { hp:5, speed:2, attack:3, range:4, glyph:'R', color:'#5ad1c5',
    desc:'Pierces a line of 4 hexes in a chosen direction AND the opposite direction, damaging every enemy on both lines.' },
  Medic:    { hp:6, speed:2, heal:2, glyph:'M', color:'#7aa2ff',
    desc:'Heals itself and its teammate for 2 HP (scales with upgrades).' },
  Elephant:     { hp:8, speed:1, attack:2, range:1, knockback:4, glyph:'T', color:'#ffd166',
    desc:'Slams nearby enemies for 2 damage and knocks them back up to 4 hexes.' },
  Runner:   { hp:1, speed:3, attack:2, aoeRange:2, glyph:'N', color:'#7ee787',
    desc:'Moves up to its speed in a straight line along the 1, 3, 5, 7, 9, and 11 o’clock directions. Deals 2 damage to all enemies within 2 hexes.' },
  Magician: { hp:4, speed:2, glyph:'G', color:'#c084fc',
    desc:'Moves to adjacent hexes or jumps two hexes in six directions. Can swap places with its teammate.' },
  Riftling: { hp:3, speed:2, attack:3, glyph:'R', color:'#e4aaff',
    desc:'Teleports up to its speed to open land, passing over units, enemies, and terrain. Void Line damages enemies between it and its living teammate.' },
  Assassin: { hp:4, speed:2, attack:4, range:1, glyph:'A', color:'#ff647c',
    desc:'Strikes an adjacent enemy, then vaults over enemies in a straight line to open ground beyond them.' },
  'Water Guardian': { hp:5, speed:2, attack:2, range:2, glyph:'W', color:'#63d9ef',
    desc:'Walks on water. Attacks one hex two spaces away in a Magician direction for 2 damage. On water, the attack splashes to adjacent hexes and heals 1 HP per enemy hit.' },
  Fox: { hp:5, speed:2, glyph:'F', color:'#ff7043',
    desc:'Ignites an empty land hex within 3 hexes. Fire stays walkable and deals 2 damage to any unit that enters it.' },
};
const UNIT_LIST = ['Ranger','Medic','Elephant','Runner','Magician','Riftling','Assassin','Water Guardian','Fox'];

const ENEMY_DEFS = {
  grunt:  { name:'Grunt',  hp:3, speed:3, attack:1, range:1, glyph:'g', color:'#ff8b6b' },
  brute:  { name:'Brute',  hp:9, speed:1, attack:3, range:1, glyph:'b', color:'#e14b4b' },
  archer: { name:'Archer', hp:3, speed:2, attack:2, range:3, glyph:'a', color:'#ff5e9c' },
  hound:  { name:'Hound',  hp:5, speed:3, attack:2, range:1, glyph:'h', color:'#ffb347' },
  bob:    { name:'Bob',hp:6, speed:2, attack:3, range:3, glyph:'w', color:'#c084fc' },
  warden: { name:'Warden', hp:14,speed:1, attack:4, range:1, glyph:'W', color:'#b54747' },
  snake:  { name:'Snake',  hp:24, speed:2, attack:5, range:2, glyph:'s', color:'#a3e635' },
};

// persistent run state
let run = null;
function freshRun(chosen){
  return {
    chosen,                            // ['Ranger','Medic']
    level:1, depth:0,
    turns:0, kills:0, coins:0,
    routeCurrent:'r0-c1',
    routePrevious:null,
    checkpoint:{level:1,nodeId:'r0-c1',row:0,col:1},
    route:buildRoute(),
    units: chosen.map(t=>({type:t, hp:UNIT_DEFS[t].hp, maxHp:UNIT_DEFS[t].hp, wasDead:false})),
    global:{ hpAllBonus:0, fullHealStart:false, shieldStart:false, regenPerTurn:0, lifesteal:false, enemySpeedMalus:0, enemyAttackMalus:0, repeatActionsFirstTurns:false },
    buffs:{
      Ranger:{hpBonus:0,speedBonus:0,attack:0,range:0},
      Medic:{hpBonus:0,healBonus:0,speedBonus:0},
      Elephant:{hpBonus:0,speedBonus:0,attack:0,range:0,knockback:0,firstMoveBonus:false},
      Runner:{hpBonus:0,speedBonus:0,attack:0},
      Magician:{hpBonus:0,swapHeal:false},
      Riftling:{hpBonus:0,speedBonus:0},
      Assassin:{hpBonus:0,speedBonus:0,attack:0},
      'Water Guardian':{hpBonus:0,speedBonus:0,attack:0,range:0},
      Fox:{hpBonus:0,speedBonus:0,fireRange:0,fireDamage:0},
    },
    upgradesTaken:[],
  };
}

function buildRoute(){
  const nodes=[];
  const layout=[
    [null,{level:1,checkpoint:true,kind:'checkpoint'},null],
    [null,{level:2,checkpoint:false,kind:'road'},null],
    [{level:3,checkpoint:false,kind:'left'}, {level:3,checkpoint:true,kind:'checkpoint'}, {level:4,checkpoint:false,kind:'right'}],
    [null,{level:4,checkpoint:false,kind:'road'},null],
    [{level:5,checkpoint:false,kind:'left'}, {level:5,checkpoint:true,kind:'checkpoint'}, {level:6,checkpoint:false,kind:'right'}],
    [null,{level:6,checkpoint:false,kind:'checkpoint'},null],
  ];
  for(let row=0;row<layout.length;row++){
    nodes[row]=[];
    for(let col=0;col<3;col++){
      const def=layout[row][col];
      if(!def) continue;
      nodes[row][col]={id:'r'+row+'-c'+col,row,col,...def,status:row===0?'current':'closed'};
    }
  }
  return {nodes};
}

// live game state
let game = null;
let selectedUnit=null, hoveredUnit=null, hoveredEnemy=null;
let preview = {walkable:new Set(), targets:new Set(), affected:new Set()};
let pulseT=0, lastTs=0;
let busy=false; // disables input during enemy turn / animations
// animation timings (ms)
const ANIM_MOVE=260, ANIM_ENEMY_STEP=190, ANIM_LUNGE=170, ANIM_HIT=340, ANIM_KB=260, ABILITY_DUR=480;
const easeInOut = k => k<0.5 ? 2*k*k : 1-Math.pow(-2*k+2,2)/2;

function makeUnit(type, owner, spawnHex, playerIndex){
  const isPlayer = owner==='player';
  const d = isPlayer ? UNIT_DEFS[type] : ENEMY_DEFS[type];
  if(!d) throw new Error("No def for unit type: "+type);
  const b = isPlayer ? run.buffs[type] : null;
  const maxHp = d.hp + (isPlayer ? ((b.hpBonus||0) + run.global.hpAllBonus) : 0);
  const carried = isPlayer ? run.units[playerIndex] : null;
  let hp;
  if(isPlayer){
    if(run.global.fullHealStart || carried.wasDead) hp=maxHp;
    else hp = Math.min(carried.hp, maxHp);
    carried.wasDead=false; carried.hp=hp; carried.maxHp=maxHp;
  } else { hp=maxHp; }
  const u = {
    type, owner,
    glyph:d.glyph, color:d.color,
    spawn:{...spawnHex}, hex:{...spawnHex},
    maxHp, hp,
    speed: d.speed + (isPlayer ? (b.speedBonus||0) : 0),
    attack:(d.attack||0) + (isPlayer ? (b.attack||0) : 0),
    range:(d.range||0) + (isPlayer ? (b.range||0) : 0),
    heal:(d.heal||0) + (isPlayer ? (b.healBonus||0) : 0),
    knockback:(d.knockback||0) + (isPlayer ? (b.knockback||0) : 0),
    aoeRange: d.aoeRange||0,
    firstMoveBonus: isPlayer && !!b.firstMoveBonus, firstMoveUsed:false,
    shield: isPlayer && run.global.shieldStart ? 1 : 0,
    swapHeal: isPlayer && type==='Magician' ? !!b.swapHeal : false,
    usedActions:new Set(), anim:null, dead:false,
  };
  if(isPlayer) u.runRef = carried;
  return u;
}

const ENEMY_ROSTERS = {
  1:['grunt'],
  2:['grunt','grunt'],
  3:['grunt','grunt','brute'],
  4:['grunt','grunt','grunt','grunt'],
  5:['grunt','grunt','archer'],
  6:['grunt','grunt','hound','hound','brute'],
  7:['grunt','hound','hound','archer','archer'],
  8:['brute','brute','bob','bob'],
  9:['snake'],
  10:['hound','hound','hound','hound'],
  11:['hound','hound','archer','archer','bob'],
  12:['hound','hound','hound','bob','snake'],
  13:['archer','archer','archer','snake'],
  14:['snake','snake','snake','snake'],
  15:['archer','archer','snake','snake','bob','bob'],
  16:['bob','bob','bob','bob','bob','bob','bob','bob'],
  17:['archer','archer','snake','snake','archer','archer','snake','snake'],
};

function getRouteNode(id){
  if(!run||!run.route) return null;
  for(const row of run.route.nodes){
    for(const node of row){
      if(node&&node.id===id) return node;
    }
  }
  return null;
}

function getParentRouteNode(node){
  if(!node) return null;
  if(node.row===1) return getRouteNode('r0-c1');
  if(node.row===2) return getRouteNode('r1-c1');
  if(node.row===3) return getRouteNode('r2-c1');
  if(node.row===4) return getRouteNode('r3-c1');
  if(node.row===5) return getRouteNode('r4-c1');
  return null;
}

function enemyRoster(level){
  const rosterLevel=Math.max(1,Math.min(17,Math.floor(level)));
  return ENEMY_ROSTERS[rosterLevel].slice();
}

function startLevel(level){
  buildMap(level);
  const node=getRouteNode(run.routeCurrent);
  if(node&&node.checkpoint){
    run.checkpoint={level:node.level,nodeId:node.id,row:node.row,col:node.col};
  }
  const revisitingCompleted=node?.status==='completed';
  const units=[];
  run.chosen.forEach((t,i)=>{
    const sp=PLAYER_SPAWNS[i];
    units.push(makeUnit(t,'player',sp,i));
  });
  const roster=enemyRoster(level);
  const enemies=[];
  const enemySlots=[...currentWorld.enemySpawns, ...currentWorld.enemyExtra];
  if(!revisitingCompleted) roster.forEach((t,i)=>{
    const cr=enemySlots[i%enemySlots.length];
    const sp=offsetToAxial(cr[0],cr[1]);
    const e=makeUnit(t,'enemy',sp);
    e.attack=Math.max(1,e.attack-run.global.enemyAttackMalus);
    enemies.push(e);
  });
  game={
    level, world:currentWorld, units, enemies,
    playerSpawns:PLAYER_SPAWNS.map(s=>({...s})),
    enemySpawns:ENEMY_SPAWNS.map(s=>({...s})),   // green hexes = win targets
    turnActionsUsed:0, turnNumber:1,
    turn:'player', log:[], over:false,
    fireHexes:new Set(),
    coinDrops:new Map(),
    doors:[],
    doorsUnlocked:revisitingCompleted,
    levelCleared:revisitingCompleted,
    flashes:[], floaters:[],
  };
  selectedUnit=null; hoveredUnit=null; clearPreview();
  setupDoors();
  // start-of-turn regen for player handled in beginPlayerTurn
  beginPlayerTurn(true);
  pushLog("p", "Level "+level+" begins in "+currentWorld.name+" — "+enemies.length+" enemy unit(s).");
  renderHud(); renderUnitCards(); fitCanvas();
}

function setupDoors(){
  const current=getRouteNode(run.routeCurrent);
  if(current&&current.status==='closed') current.status='open';
  const choices=typeof availableRouteNodes==='function'?availableRouteNodes(current):[];
  game.doors=[];
  const previous=getRouteNode(run.routePrevious);
  if(previous&&(previous.status==='completed'||previous.status==='open')){
    const sp=offsetToAxial(0,8);
    if(inMap(sp.q,sp.r)) game.doors.push({hex:sp,nodeId:previous.id,direction:'back',kind:'back',unlocked:true});
  }
  const cols=choices.map((node,i)=>
    node.kind==='left'?0:
      node.kind==='right'?7:
        choices.length===1?1:i===0?0:i===choices.length-1?7:1
  );
  choices.forEach((node,i)=>{
    const col=cols[i];
    const sp=offsetToAxial(col,9);
    if(inMap(sp.q,sp.r)) game.doors.push({hex:sp,nodeId:node.id,direction:node.kind==='left'?'left':node.kind==='right'?'right':'straight',kind:'forward',unlocked:game.levelCleared});
  });
  if(choices.length===0&&game.levelCleared){
    const sp=offsetToAxial(7,8);
    if(inMap(sp.q,sp.r)) game.doors.push({hex:sp,nodeId:null,direction:'exit',kind:'exit',unlocked:game.levelCleared});
  }
}

function collectCoinDropsAt(hex){
  if(!game) return 0;
  const k=key(hex);
  const amount=game.coinDrops.get(k);
  if(!amount) return 0;
  game.coinDrops.delete(k);
  run.coins+=amount;
  addFloater(hex.q,hex.r,'+'+amount+' coin'+(amount===1?'':'s'),'#ffd166');
  pushLog('p','Collected '+amount+' coin'+(amount===1?'':'s')+'.');
  renderHud();
  return amount; fitCanvas();
}

// ================= HELPERS =================
function allUnits(){ return game.units.concat(game.enemies); }
function alivePlayers(){ return game.units.filter(u=>!u.dead); }
function aliveEnemies(){ return game.enemies.filter(u=>!u.dead); }
function unitAt(q,r){ return allUnits().find(u=>!u.dead && u.hex.q===q && u.hex.r===r); }
function enemyAt(h){ return game.enemies.find(u=>!u.dead && u.hex.q===h.q && u.hex.r===h.r); }
function playerAt(h){ return game.units.find(u=>!u.dead && u.hex.q===h.q && u.hex.r===h.r); }
function isOccupied(q,r){ return !!unitAt(q,r); }
function otherPlayer(unit){ return game.units.find(u=>u!==unit && !u.dead); }

function canUseAction(unit,type){
  if(game&&game.levelCleared) return type==='walk';
  if(!unit.usedActions.has(type)) return true;
  return run.global.repeatActionsFirstTurns&&game.turnNumber<=2&&(type==='walk'||type==='ability');
}

function effectiveSpeed(u){
  if(u.owner==='player' && u.firstMoveBonus && !u.firstMoveUsed) return u.speed+1;
  if(u.owner==='enemy'){ const mal=Math.max(0,run.global.enemySpeedMalus); return Math.max(1,u.speed-mal); }
  return u.speed;
}

function nearestPlayer(from){
  let best=null, bd=1e9;
  for(const p of alivePlayers()){ const d=hexDistance(from,p.hex); if(d<bd){bd=d;best=p;} }
  return best;
}

function clearPreview(){ preview={walkable:new Set(), targets:new Set(), affected:new Set()}; }

function computeWalkable(unit){
  if(unit.type==='Magician') return computeMagicianWalkable(unit);
  if(unit.type==='Runner') return computeDirectionalWalkable(unit,HEX_DIRS,effectiveSpeed(unit));
  if(unit.type==='Riftling'){
    return new Set(hexesInRange(unit.hex,effectiveSpeed(unit))
      .filter(h=>canRiftlingTeleportTo(unit,h))
      .map(key));
  }

  const speed=effectiveSpeed(unit);
  const visited=new Map(); visited.set(key(unit.hex),0);
  const queue=[unit.hex]; const reach=new Set();
  while(queue.length){
    const cur=queue.shift(); const steps=visited.get(key(cur));
    if(steps>=speed) continue;
    for(let d=0;d<6;d++){
      const n=hexNeighbor(cur,d); const k=key(n);
      if(visited.has(k)||!inMap(n.q,n.r)||isObstacle(n.q,n.r)||isOccupied(n.q,n.r)) continue;
      if(isWater(n.q,n.r)&&!canCrossWater(unit)) continue;
      visited.set(k,steps+1);
      if(!isWater(n.q,n.r)||canStandOnWater(unit)) reach.add(k);
      queue.push(n);
    }
  }
  return reach;
}

function canRiftlingTeleportTo(unit,target){
  return hexDistance(unit.hex,target)<=effectiveSpeed(unit)
    &&inMap(target.q,target.r)
    &&terrainAt(target.q,target.r)==='land'
    &&!isOccupied(target.q,target.r);
}

function canCrossWater(unit){
  return canStandOnWater(unit);
}

function canStandOnWater(unit){
  return unit.type==='Water Guardian';
}

function computeMagicianWalkable(unit){
  const reach=new Set();
  const destinations=[
    ...HEX_DIRS.map((_,dir)=>hexNeighbor(unit.hex,dir)),
    ...MAGICIAN_MOVE_DIRS.map(([dq,dr])=>({q:unit.hex.q+dq,r:unit.hex.r+dr})),
  ];
  for(const next of destinations){
    if(!inMap(next.q,next.r)||isObstacle(next.q,next.r)||isWater(next.q,next.r)||isOccupied(next.q,next.r)) continue;
    const between=hexLineBetween(unit.hex,next).slice(1,-1);
    if(between.some(h=>isObstacle(h.q,h.r)||isWater(h.q,h.r))) continue;
    reach.add(key(next));
  }
  return reach;
}

function computeDirectionalWalkable(unit,directions,maxSteps){
  const reach=new Set();
  for(const [dq,dr] of directions){
    let cur=unit.hex;
    for(let step=1;step<=maxSteps;step++){
      const next={q:cur.q+dq,r:cur.r+dr};
      const k=key(next);
      if(!inMap(next.q,next.r)||isObstacle(next.q,next.r)||isOccupied(next.q,next.r)) break;
      if(isWater(next.q,next.r)){
        if(!canCrossWater(unit)) break;
        cur=next;
        continue;
      }
      reach.add(k);
      cur=next;
    }
  }
  return reach;
}

function canAttackHex(from,to,range){
  const distance=hexDistance(from,to);
  if(distance>range) return false;
  const blocksAttack=(h)=>{
    const terrain=terrainAt(h.q,h.r);
    return terrain==='mountain'||terrain==='water';
  };
  if(distance===2){
    // A two-hex ray can pass through either of its two intermediate cells.
    return HEX_DIRS
      .map(([dq,dr])=>({q:from.q+dq,r:from.r+dr}))
      .some(h=>inMap(h.q,h.r)&&hexDistance(h,to)===1&&!blocksAttack(h));
  }
  const between=hexLineBetween(from,to).slice(1,-1);
  for(const h of between){
    if(blocksAttack(h)) return false;
  }
  return true;
}

function elephantEnemiesInRange(unit){
  const range=Math.max(1,unit.range||0);
  return hexesInRange(unit.hex,range)
    .filter(h=>canAttackHex(unit.hex,h,range))
    .map(h=>({hex:h,enemy:enemyAt(h)}))
    .filter(hit=>hit.enemy);
}

function attackableHexesInRange(center,range){
  return [...MAP.values()].filter(h=>(h.terrain==='land'||isOccupied(h.q,h.r))&&!(h.q===center.q&&h.r===center.r))
    .filter(h=>hexDistance(center,h)<=range&&canAttackHex(center,h,range));
}

function assassinStrikeOptions(unit){
  const options=new Map();
  for(let dir=0;dir<6;dir++){
    const target=hexNeighbor(unit.hex,dir);
    if(!inMap(target.q,target.r)||isObstacle(target.q,target.r)||isWater(target.q,target.r)) continue;
    const enemy=enemyAt(target);
    if(!enemy) continue;
    let landing=hexNeighbor(target,dir);
    while(enemyAt(landing)) landing=hexNeighbor(landing,dir);
    if(!inMap(landing.q,landing.r)||isObstacle(landing.q,landing.r)
      ||isWater(landing.q,landing.r)||isOccupied(landing.q,landing.r)) continue;
    options.set(key(target),{enemy,landing});
  }
  return options;
}

// returns {targets:Set, affected:Set, cast:fn}
function computeAbility(unit){
  const d=UNIT_DEFS[unit.type];
  if(unit.type==='Ranger'){
    const targets=new Set(), affected=new Set();
    for(let dir=0;dir<6;dir++){
      for(const h of lineFrom(unit.hex,dir,unit.range)){ targets.add(key(h)); if(enemyAt(h)) affected.add(key(h)); }
    }
    return {targets, affected, cast:(th)=>rangerCast(unit,th)};
  }
  if(unit.type==='Medic'){
    const targets=new Set([key(unit.hex)]); const ally=otherPlayer(unit);
    if(ally) targets.add(key(ally.hex));
    const affected=new Set(targets);
    return {targets, affected, cast:()=>medicCast(unit)};
  }
  if(unit.type==='Elephant'){
    const affected=new Set();
    for(const hit of elephantEnemiesInRange(unit)) affected.add(key(hit.hex));
    const targets=new Set([key(unit.hex)]); // self-cast
    return {targets, affected, cast:()=>elephantCast(unit)};
  }
  if(unit.type==='Runner'){
    const affected=new Set();
    for(const h of hexesInRange(unit.hex,unit.aoeRange)){ if(canAttackHex(unit.hex,h,unit.aoeRange)&&enemyAt(h)) affected.add(key(h)); }
    const targets=new Set([key(unit.hex)]);
    return {targets, affected, cast:()=>runnerCast(unit)};
  }
  if(unit.type==='Magician'){
    const ally=otherPlayer(unit);
    const targets=new Set(); if(ally&&!isWater(ally.hex.q,ally.hex.r)) targets.add(key(ally.hex));
    const affected=new Set(targets);
    return {targets, affected, cast:()=>mageCast(unit)};
  }
  if(unit.type==='Riftling'){
    const ally=otherPlayer(unit);
    if(!ally) return {targets:new Set(), affected:new Set(), cast:()=>{}};
    const line=hexLineBetween(unit.hex,ally.hex);
    const targets=new Set([key(ally.hex)]);
    const affected=new Set(line.filter(h=>enemyAt(h)).map(key));
    return {targets, affected, cast:th=>riftlingCast(unit,th)};
  }
  if(unit.type==='Assassin'){
    const targets=new Set(assassinStrikeOptions(unit).keys());
    return {targets, affected:new Set(targets), cast:th=>assassinCast(unit,th)};
  }
  if(unit.type==='Water Guardian'){
    const targets=new Set(), affected=new Set();
    const standingOnWater=isWater(unit.hex.q,unit.hex.r);
    for(const [dq,dr] of MAGICIAN_MOVE_DIRS){
      const target={q:unit.hex.q+dq,r:unit.hex.r+dr};
      if(!inMap(target.q,target.r)||terrainAt(target.q,target.r)==='mountain'||!canAttackHex(unit.hex,target,unit.range)) continue;
      targets.add(key(target));
      const impact=standingOnWater?[target,...HEX_DIRS.map((_,d)=>hexNeighbor(target,d))]:[target];
      for(const h of impact){
        if(!inMap(h.q,h.r)) continue;
        if(enemyAt(h)) affected.add(key(h));
      }
    }
    return {targets, affected, cast:th=>waterGuardianCast(unit,th)};
  }
  if(unit.type==='Fox'){
    const range=3+(run.buffs.Fox.fireRange||0);
    const targets=new Set(hexesInRange(unit.hex,range)
      .filter(h=>h.terrain==='land'&&!isOccupied(h.q,h.r)&&!game.fireHexes.has(key(h))
        &&canAttackHex(unit.hex,h,range))
      .map(key));
    return {targets, affected:new Set(targets), cast:th=>foxCast(unit,th)};
  }
  return {targets:new Set(), affected:new Set(), cast:()=>{}};
}

function hexesInRange(center,range){
  const out=[];
  for(const h of MAP.values()){ if(hexDistance(center,h)<=range && !(h.q===center.q&&h.r===center.r)) out.push(h); }
  return out;
}
