const games=new Map(),pending=new Map(),legacyAssets=new Map();
const loaders={
  'pocket-pokemon':()=>import('./games/pocket-pokemon.js').then(module=>({game:module.pocketPokemon})),
  'tin-helm':()=>import('./games/tin-helm.js').then(module=>({game:module.tinHelm})),
  'tin-realm':()=>import('./games/tin-realm.js').then(module=>({game:module.tinRealm})),
  'mouse-patrol':()=>import('./games/mouse-patrol.js').then(module=>({game:module.mousePatrol})),
  'count-of-nine':()=>import('./games/count-of-nine.js').then(module=>({game:module.countOfNine})),
  friday:()=>import('./games/friday.js').then(module=>({game:module.friday})),
  grove:()=>import('./games/grove.js').then(module=>({game:module.grove,assets:module.builtinAssets})),
  'iron-helm':()=>import('./games/iron-helm.js').then(module=>({game:module.ironHelm})),
  'mage-knight':()=>import('./games/mage-knight.js').then(async ({mageKnight})=>{
    await mageKnight.loadLocalArt();return {game:mageKnight};
  }),
  'fields-of-arle':()=>import('./games/fields-of-arle.js').then(module=>({game:module.fieldsOfArle})),
  'one-deck-dungeon':()=>import('./games/one-deck-dungeon.js').then(module=>({game:module.oneDeckDungeon})),
  'kingdom-legacy':()=>import('./games/kingdom-legacy.js').then(module=>({game:module.kingdomLegacy})),
  'pocket-paladin':()=>import('./games/pocket-paladin.js').then(module=>({game:module.pocketPaladin})),
  'for-northwood':()=>import('./games/for-northwood.js').then(module=>({game:module.northwood})),
  '52-realms':()=>import('./games/52-realms.js').then(module=>({game:module.realms})),
  'mini-rogue':()=>import('./games/mini-rogue.js').then(module=>({game:module.miniRogue})),
  clever:()=>import('./games/clever.js').then(module=>({game:module.clever})),
  sprawlopolis:()=>import('./games/sprawlopolis.js').then(module=>({game:module.sprawlopolis}))
};
export const gameFor=id=>games.get(id);
export const legacyAssetsFor=id=>legacyAssets.get(id)||[];
export function registerGame(game,assets){games.set(game.id,game);if(assets)legacyAssets.set(game.id,assets);return game;}
export function loadGame(id){
  if(games.has(id)||!Object.hasOwn(loaders,id))return Promise.resolve(games.get(id));
  if(!pending.has(id))pending.set(id,loaders[id]().then(({game,assets})=>registerGame(game,assets)).catch(error=>{pending.delete(id);throw error;}));
  return pending.get(id);
}
