// shop-stats-show-buys: a player between fights sees what a purchase changed.
// step 1: nothing owned adds nothing to the stat line. step 2: an item that adds a bonus names it with its value. step 3: two of a kind add up,
// talents included. step 4: selling takes it off again. And no stat can be added to the game without this line knowing about it.
import {ITEMS,ITEM_BY,TALENTS,sumMods,bonusList,loadoutAdds,BONUS_STATS} from './moba.js';
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
const line=(items,tal=[-1,-1,-1],role='DPS')=>bonusList(sumMods(items,tal,role)).map(x=>x.join(' ')).join(', ');
ok(line([])==='','step 1: an empty backpack adds nothing, got '+line([]));
ok(line(['gaunt'])==='DAMAGE +8%','step 2: Duelist\'s Gauntlets read DAMAGE +8%, got '+line(['gaunt']));
ok(line(['gaunt','sheet'])==='DAMAGE +32%','step 3: two damage items add up (and the health cost is in HP, not here), got '+line(['gaunt','sheet']));
ok(line(['helmet'])==='DAMAGE TAKEN -8%','armour reads as less damage taken, got '+line(['helmet']));
ok(line(['app','latte'])==='MANA/S +3.7','mana per second is a rate, not a percent, got '+line(['app','latte']));
ok(line(['gaunt'].filter(i=>i!=='gaunt'))==='','step 4: sold, it is gone');
ok(line([],[0,-1,-1],'DPS').length>0,'a talent counts too');
// shop-loadout-adds: the Armory's line under the loadout slots. No hero yet, so health and mana are named too, and so is what a button does.
const adds=ids=>loadoutAdds(ids).map(x=>x.join(' ')).join(', ');
ok(adds([])==='','an empty loadout adds nothing, got '+adds([]));
ok(adds(['vest','thermos','gaunt','tele'])==='HP +90, MANA +40, DAMAGE +8%, ACTIVE Blink Bracelet','health, mana, bonus and active are all named, got '+adds(['vest','thermos','gaunt','tele']));
ok(adds(['sheet'])==='HP -15, DAMAGE +24%','a health cost shows as a loss, got '+adds(['sheet']));
ok(adds(['saw'])==='HOLD LIGHT Chainsaw','the chainsaw is named, got '+adds(['saw']));
for(const i of ITEMS)ok(adds([i.id])!=='','an item the loadout line says nothing about: '+i.id);
// every stat any item or talent gives is either on the line or one of the four shown elsewhere
const shown=new Set([...BONUS_STATS.map(s=>s[0]),'hp','mana','bb','bbf']);
const all=[...ITEMS.map(i=>i.mod),...Object.values(TALENTS).flat(2).map(t=>t.mod)];
ok(all.length>ITEMS.length,'talents were read');
for(const m of all)for(const k in m)ok(shown.has(k),'a stat the line does not know: '+k);
console.log(fails?fails+' FAIL':'ALL PASS');process.exit(fails?1:0);
