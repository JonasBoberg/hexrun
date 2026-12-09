// ================= UPGRADES =================
const UPGRADES = [
  { id:'hp_all', icon:'❤️', name:'Hardened', desc:'All your units +1 max HP (and heal that 1).', apply:r=>{ r.global.hpAllBonus+=1; for(const u of r.units){ u.maxHp+=1; u.hp+=1; } } },
  { id:'shield', icon:'🛡️', name:'Preparation', desc:'Each unit starts every level with a shield that absorbs one hit.', once:true, apply:r=>{ r.global.shieldStart=true; } },
  { id:'regen', icon:'✨', name:'Regeneration', desc:'Your units heal 1 HP at the start of each of your turns.', apply:r=>{ r.global.regenPerTurn+=1; } },
  { id:'lifesteal', icon:'🩸', name:'Lifesteal', desc:'Whenever one of your units deals damage, it heals 1 HP.', once:true, apply:r=>{ r.global.lifesteal=true; } },
  { id:'chill', icon:'❄️', name:'Chill Aura', desc:'Enemies have -1 speed (minimum 1).', apply:r=>{ r.global.enemySpeedMalus+=1; } },
  { id:'fullheal', icon:'🌟', name:'Field Clinic', desc:'All your units start every level at full HP.', once:true, apply:r=>{ r.global.fullHealStart=true; } },
  { type:'Ranger', id:'rng_range', icon:'🎯', name:'Eagle Eye', desc:'Ranger +1 attack range.', apply:r=>{ r.buffs.Ranger.range+=1; } },
  { type:'Ranger', id:'rng_dmg', icon:'⚔️', name:'Sharpshooter', desc:'Ranger +1 attack damage.', apply:r=>{ r.buffs.Ranger.attack+=1; } },
  { type:'Ranger', id:'rng_hp', icon:'❤️', name:'Survivor (Ranger)', desc:'Ranger +2 max HP.', apply:r=>{ r.buffs.Ranger.hpBonus+=2; } },
  { type:'Medic', id:'med_heal', icon:'➕', name:'Surgeon', desc:'Medic heals +1 HP.', apply:r=>{ r.buffs.Medic.healBonus+=1; } },
  { type:'Medic', id:'med_hp', icon:'❤️', name:'Field Bandages', desc:'Medic +2 max HP.', apply:r=>{ r.buffs.Medic.hpBonus+=2; } },
  { type:'Tank', id:'tk_kb', icon:'💥', name:'Earthshaker', desc:'Tank knockback +1 hex and +1 damage.', apply:r=>{ r.buffs.Tank.knockback+=1; r.buffs.Tank.attack+=1; } },
  { type:'Tank', id:'tk_jug', icon:'🏃', name:'Juggernaut', desc:"Tank's first move each level has 2 speed, then 1.", once:true, apply:r=>{ r.buffs.Tank.firstMoveBonus=true; } },
  { type:'Tank', id:'tk_hp', icon:'❤️', name:'Bulwark', desc:'Tank +3 max HP.', apply:r=>{ r.buffs.Tank.hpBonus+=3; } },
  { type:'Runner', id:'rn_dmg', icon:'⚡', name:'Adrenaline', desc:'Runner +1 attack damage.', apply:r=>{ r.buffs.Runner.attack+=1; } },
  { type:'Runner', id:'rn_hp', icon:'❤️', name:'Tough Runner', desc:'Runner +1 max HP.', apply:r=>{ r.buffs.Runner.hpBonus+=1; } },
  { type:'Runner', id:'rn_spd', icon:'🏃', name:'Sprinter', desc:'Runner +1 speed.', apply:r=>{ r.buffs.Runner.speedBonus+=1; } },
  { type:'Magician', id:'mg_swap', icon:'💞', name:'Soul Link', desc:'After Magician swaps, both units heal 1 HP.', once:true, apply:r=>{ r.buffs.Magician.swapHeal=true; } },
  { type:'Magician', id:'mg_hp', icon:'❤️', name:'Warded', desc:'Magician +2 max HP.', apply:r=>{ r.buffs.Magician.hpBonus+=2; } },
];

function offerUpgrades(){
  const pool=UPGRADES.filter(u=>{
    if(u.type && !run.chosen.includes(u.type)) return false;
    if(u.once && run.upgradesTaken.includes(u.id)) return false;
    return true;
  });
  const shuffled=pool.slice();
  for(let i=shuffled.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  const three=shuffled.slice(0,3);
  if(three.length<3){ // fallback: include duplicates-safe globals
    for(const u of UPGRADES){ if(!u.once && !u.type && three.length<3 && !three.includes(u)) three.push(u); }
  }
  return three;
}

function showUpgrades(){
  setScreen('upgradeScreen');
  document.getElementById('upTitle').textContent="Level "+game.level+" cleared!";
  const grid=document.getElementById('upGrid'); grid.innerHTML='';
  for(const up of offerUpgrades()){
    const el=document.createElement('div'); el.className='upCard'; el.tabIndex=0; el.setAttribute('role','button');
    el.setAttribute('aria-label',up.name+'. '+up.desc);
    el.innerHTML='<div class="icon">'+up.icon+'</div><div class="tt">'+up.name+'</div><div class="dd">'+up.desc+'</div>';
    const chooseUpgrade=()=>{ up.apply(run); run.upgradesTaken.push(up.id); run.level+=1; setScreen('gameScreen'); startLevel(run.level); };
    el.onclick=chooseUpgrade;
    el.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); chooseUpgrade(); } };
    grid.appendChild(el);
  }
}

function showGameOver(){
  setScreen('gameOverScreen');
  document.getElementById('goTitle').textContent="Run Over";
  document.getElementById('goText').innerHTML="You cleared <b>"+run.depth+"</b> level"+(run.depth===1?'':'s')+"."
    +"<br>Squad: "+run.chosen.join(" + ")
    +"<br>Enemies defeated: "+run.kills+" · Turns survived: "+run.turns
    +"<br>Upgrades earned: "+run.upgradesTaken.length+".";
}
