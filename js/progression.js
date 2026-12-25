// ================= UPGRADES =================
const UPGRADES = [
  { id:'hp_all', icon:'❤️', name:'Hardened', desc:'All your units +1 max HP (and heal that 1).', apply:r=>{ r.global.hpAllBonus+=1; for(const u of r.units){ u.maxHp+=1; u.hp+=1; } } },
  { id:'shield', icon:'🛡️', name:'Preparation', desc:'Each unit starts every level with a shield that absorbs one hit.', once:true, apply:r=>{ r.global.shieldStart=true; } },
  { id:'regen', tier:'silver', icon:'✨', name:'Regeneration', desc:'Your units heal 1 HP at the start of each of your turns.', apply:r=>{ r.global.regenPerTurn+=1; } },
  { id:'lifesteal', icon:'🩸', name:'Lifesteal', desc:'Whenever one of your units deals damage, it heals 1 HP.', once:true, apply:r=>{ r.global.lifesteal=true; } },
  { id:'chill', tier:'silver', icon:'❄️', name:'Chill Aura', desc:'Enemies have -1 speed (minimum 1).', apply:r=>{ r.global.enemySpeedMalus+=1; } },
  { id:'rations', icon:'🥖', name:'Trail Rations', desc:'Restore 2 HP to each unit now.', once:true, apply:r=>{ for(const u of r.units) u.hp=Math.min(u.maxHp,u.hp+2); } },
  { id:'smoke', tier:'silver', icon:'🌫️', name:'Smoke Bombs', desc:'Enemies deal 1 less damage (minimum 1).', once:true, apply:r=>{ r.global.enemyAttackMalus+=1; } },
  { id:'fullheal', icon:'🌟', name:'Field Clinic', desc:'All your units start every level at full HP.', once:true, apply:r=>{ r.global.fullHealStart=true; } },
  { type:'Ranger', id:'rng_range', icon:'🎯', name:'Eagle Eye', desc:'Ranger +1 attack range.', apply:r=>{ r.buffs.Ranger.range+=1; } },
  { type:'Ranger', id:'rng_dmg', icon:'⚔️', name:'Sharpshooter', desc:'Ranger +1 attack damage.', apply:r=>{ r.buffs.Ranger.attack+=1; } },
  { type:'Ranger', id:'rng_speed', tier:'silver', icon:'🏃', name:'Swift Quiver', desc:'Ranger +1 movement speed.', apply:r=>{ r.buffs.Ranger.speedBonus+=1; } },
  { type:'Ranger', id:'rng_hp', icon:'❤️', name:'Survivor (Ranger)', desc:'Ranger +2 max HP.', apply:r=>{ r.buffs.Ranger.hpBonus+=2; } },
  { type:'Medic', id:'med_heal', icon:'➕', name:'Surgeon', desc:'Medic heals +1 HP.', apply:r=>{ r.buffs.Medic.healBonus+=1; } },
  { type:'Medic', id:'med_speed', tier:'silver', icon:'🏃', name:'Quickstep', desc:'Medic +1 movement speed.', apply:r=>{ r.buffs.Medic.speedBonus+=1; } },
  { type:'Medic', id:'med_hp', icon:'❤️', name:'Field Bandages', desc:'Medic +2 max HP.', apply:r=>{ r.buffs.Medic.hpBonus+=2; } },
  { type:'Elephant', id:'tk_kb', icon:'💥', name:'Earthshaker', desc:'Elephant knockback +1 hex and +1 damage.', apply:r=>{ r.buffs.Elephant.knockback+=1; r.buffs.Elephant.attack+=1; } },
  { type:'Elephant', id:'tk_jug', icon:'🏃', name:'Juggernaut', desc:"Elephant gets +1 movement speed on its first move each level.", once:true, apply:r=>{ r.buffs.Elephant.firstMoveBonus=true; } },
  { type:'Elephant', id:'tk_range', tier:'silver', icon:'💥', name:'Seismic Slam', desc:'Elephant attacks all enemies within 2 hexes with its ability.', once:true, apply:r=>{ r.buffs.Elephant.range+=1; } },
  { type:'Elephant', id:'tk_speed', tier:'silver', icon:'🏃', name:'Iron Stride', desc:'Elephant +1 movement speed.', once:true, apply:r=>{ r.buffs.Elephant.speedBonus+=1; } },
  { type:'Elephant', id:'tk_hp', icon:'❤️', name:'Bulwark', desc:'Elephant +2 max HP.', apply:r=>{ r.buffs.Elephant.hpBonus+=2; } },
  { type:'Runner', id:'rn_dmg', icon:'⚡', name:'Adrenaline', desc:'Runner +1 attack damage.', apply:r=>{ r.buffs.Runner.attack+=1; } },
  { type:'Runner', id:'rn_hp', icon:'❤️', name:'Tough Runner', desc:'Runner +1 max HP.', apply:r=>{ r.buffs.Runner.hpBonus+=1; } },
  { type:'Runner', id:'rn_spd', icon:'🏃', name:'Sprinter', desc:'Runner +1 speed.', apply:r=>{ r.buffs.Runner.speedBonus+=1; } },
  { type:'Magician', id:'mg_swap', icon:'💞', name:'Soul Link', desc:'After Magician swaps, both units heal 1 HP.', once:true, apply:r=>{ r.buffs.Magician.swapHeal=true; } },
  { type:'Magician', id:'mg_hp', icon:'❤️', name:'Warded', desc:'Magician +2 max HP.', apply:r=>{ r.buffs.Magician.hpBonus+=2; } },
  { type:'Riftling', id:'rf_hp', icon:'💜', name:'Veilbound', desc:'Riftling +2 max HP.', apply:r=>{ r.buffs.Riftling.hpBonus+=2; } },
  { type:'Assassin', id:'as_dmg', icon:'🗡️', name:'Keen Edge', desc:'Assassin +1 strike damage.', apply:r=>{ r.buffs.Assassin.attack+=1; } },
  { type:'Assassin', id:'as_hp', icon:'❤️', name:'Smoke Veil', desc:'Assassin +2 max HP.', apply:r=>{ r.buffs.Assassin.hpBonus+=2; } },
  { type:'Assassin', id:'as_speed', tier:'silver', icon:'🏃', name:'Fleet Step', desc:'Assassin +1 movement speed.', apply:r=>{ r.buffs.Assassin.speedBonus+=1; } },
  { type:'Water Guardian', id:'wg_dmg', icon:'🌊', name:'Tidal Force', desc:'Water Guardian +1 attack damage.', apply:r=>{ r.buffs['Water Guardian'].attack+=1; } },
  { type:'Water Guardian', id:'wg_hp', icon:'❤️', name:'Deep Reserves', desc:'Water Guardian +2 max HP.', apply:r=>{ r.buffs['Water Guardian'].hpBonus+=2; } },
  { type:'Water Guardian', id:'wg_speed', tier:'silver', icon:'🏃', name:'Swift Current', desc:'Water Guardian +1 movement speed.', apply:r=>{ r.buffs['Water Guardian'].speedBonus+=1; } },
  { type:'Fox', id:'fox_fire_damage', tier:'silver', icon:'🔥', name:'Foxfire', desc:'Fox’s fire deals +1 damage when a unit enters it.', apply:r=>{ r.buffs.Fox.fireDamage+=1; } },
  { type:'Fox', id:'fox_fire_range', tier:'silver', icon:'🦊', name:'Wildfire', desc:'Fox can ignite hexes 1 hex farther away.', apply:r=>{ r.buffs.Fox.fireRange+=1; } },
  { type:'Fox', id:'fox_speed', tier:'silver', icon:'🏃', name:'Swiftstep', desc:'Fox +1 movement speed.', apply:r=>{ r.buffs.Fox.speedBonus+=1; } },
  { type:'Fox', id:'fox_hp', icon:'❤️', name:'Emberheart', desc:'Fox +2 max HP.', apply:r=>{ r.buffs.Fox.hpBonus+=2; } },
  { id:'opening_tempo', tier:'silver', icon:'⏱️', name:'Opening Tempo', desc:'During the first 2 turns of each level, you may use Walk or Ability twice in a turn.', once:true, apply:r=>{ r.global.repeatActionsFirstTurns=true; } },
];

function upgradeTier(upgrade){ return upgrade.tier||'bronze'; }

function upgradeCost(upgrade){
  return upgradeTier(upgrade)==='silver'?18:12;
}

function availableRouteNodes(node){
  if(!node) return [];
  if(node.row===0) return [getRouteNode('r1-c1')].filter(Boolean);
  if(node.row===1) return [getRouteNode('r2-c0'),getRouteNode('r2-c1'),getRouteNode('r2-c2')].filter(Boolean);
  if(node.row===2) return [getRouteNode('r3-c1')].filter(Boolean);
  if(node.row===3) return [getRouteNode('r4-c0'),getRouteNode('r4-c1'),getRouteNode('r4-c2')].filter(Boolean);
  if(node.row===4) return [getRouteNode('r5-c1')].filter(Boolean);
  return [];
}

function showRouteAndShop(){
  const current=getRouteNode(run.routeCurrent);
  if(current){ current.status='completed'; }
  const choices=availableRouteNodes(current);
  for(const node of choices) node.status='open';

  setScreen('upgradeScreen');
  document.getElementById('upTitle').textContent=current&&current.row===5?'Road cleared — victory!':'Level '+game.level+' cleared!';
  const subtitle=document.getElementById('upSubtitle');
  subtitle.innerHTML=current&&current.row===5
    ? 'Coins: <b>'+run.coins+'</b>. Every enemy on the final level was defeated.'
    : 'Coins: <b id="coinCount">'+run.coins+'</b>. Buy upgrades, then choose an open road.';
  const grid=document.getElementById('upGrid'); grid.innerHTML='';
  const eligible=UPGRADES.filter(u=>
    (!u.type||run.chosen.includes(u.type))&&
    (!u.once||!run.upgradesTaken.includes(u.id))
  );
  for(const up of eligible){
    if(up.tier==='silver'&&run.coins<18&&run.upgradesTaken.includes(up.id)) continue;
    const cost=upgradeCost(up);
    const tier=upgradeTier(up);
    const el=document.createElement('button'); el.type='button';
    el.className='upCard '+tier;
    el.disabled=run.coins<cost;
    el.setAttribute('aria-label',up.name+'. '+up.desc);
    el.innerHTML='<div class="tierBadge">'+tier+' tier · '+cost+' coins</div><div class="icon">'+up.icon+'</div><div class="tt">'+up.name+'</div><div class="dd">'+up.desc+'</div>';
    el.onclick=()=>{
      if(run.coins<cost||run.upgradesTaken.includes(up.id)) return;
      run.coins-=cost;
      up.apply(run);
      run.upgradesTaken.push(up.id);
      showRouteAndShop();
    };
    grid.appendChild(el);
  }
  renderRouteChoices(choices);
}

function renderRouteChoices(choices){
  const route=document.getElementById('routeGrid');
  route.innerHTML='';
  if(choices.length===0){
    const done=document.createElement('button');
    done.type='button'; done.className='primary';
    done.textContent='New Run';
    done.onclick=()=>{ setScreen('menuScreen'); chosen=[]; renderUnitPicker(); };
    route.appendChild(done);
  }
  for(let row=0;row<run.route.nodes.length;row++){
    const rowEl=document.createElement('div');
    rowEl.className='routeRow';
    for(let col=0;col<3;col++){
      const node=run.route.nodes[row][col];
      const el=document.createElement('div');
      if(!node){ el.className='routeNode empty'; rowEl.appendChild(el); continue; }
      el.className='routeNode '+node.status+(node.checkpoint?' checkpoint':'');
      el.innerHTML='<span>'+((node.checkpoint?'◆':'●'))+'</span><b>'+node.level+'</b><small>'+((node.checkpoint?'Checkpoint':node.kind))+'</small>';
      if(node.status==='open'){
        el.className+=' selectable';
        el.tabIndex=0; el.setAttribute('role','button');
        el.onclick=()=>chooseRouteNode(node);
        el.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); chooseRouteNode(node); } };
      }
      rowEl.appendChild(el);
    }
    route.appendChild(rowEl);
  }
}

function chooseRouteNode(node){
  run.routeCurrent=node.id;
  run.level=node.level;
  setScreen('gameScreen');
  startLevel(node.level);
}

function showGameOver(){
  setScreen('gameOverScreen');
  document.getElementById('goTitle').textContent="Run Over";
  document.getElementById('goText').innerHTML="You cleared <b>"+run.depth+"</b> level"+(run.depth===1?'':'s')+"."
    +"<br>Squad: "+run.chosen.join(" + ")
    +"<br>Enemies defeated: "+run.kills+" · Turns survived: "+run.turns
    +"<br>Upgrades earned: "+run.upgradesTaken.length+".";
}
