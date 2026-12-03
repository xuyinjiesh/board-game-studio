// Eager entry for offline generation and synchronous model tests.
// Browser entry points use project-session.js and load one provider at a time.
import {grove,builtinAssets} from './games/grove.js';
import {ironHelm} from './games/iron-helm.js';
import {mageKnight} from './games/mage-knight.js';
import {pocketPaladin} from './games/pocket-paladin.js';
import {northwood} from './games/for-northwood.js';
import {realms} from './games/52-realms.js';
import {miniRogue} from './games/mini-rogue.js';
import {clever} from './games/clever.js';
import {friday} from './games/friday.js';
import {tinHelm} from './games/tin-helm.js';
import {tinRealm} from './games/tin-realm.js';
import {pocketPokemon} from './games/pocket-pokemon.js';
import {registerGame} from './game-registry.js';
import {sprawlopolis} from './games/sprawlopolis.js';
import {mousePatrol} from './games/mouse-patrol.js';
import {countOfNine} from './games/count-of-nine.js';
import {kingdomLegacy} from './games/kingdom-legacy.js';
import {oneDeckDungeon} from './games/one-deck-dungeon.js';
import {fieldsOfArle} from './games/fields-of-arle.js';
export const examples=[grove,sprawlopolis,mousePatrol,countOfNine,ironHelm,mageKnight,fieldsOfArle,oneDeckDungeon,kingdomLegacy,pocketPaladin,northwood,realms,miniRogue,clever,friday,tinHelm,tinRealm,pocketPokemon];
for(const game of examples)registerGame(game,game===grove?builtinAssets:undefined);
export * from './project-session.js';
