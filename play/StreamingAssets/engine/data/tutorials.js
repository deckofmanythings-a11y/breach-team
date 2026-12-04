// Guided tours (js/app/tutorial.js on the web, App/Tutorial.cs in Unity). One text source for both clients;
// each client maps a step's `id` to its own element. Written in the base game's words: a skin renames them on
// screen like any other text. `contract` replaces `text` during a 72-Hour Contract run; `optional` steps are
// skipped when the client has nothing to point at (e.g. no Intel Room yet).
export const TUTORIAL_VERSION = 1;   // bump to show a changed tour again to players who finished it

export const DEPLOY_TUTORIAL = [
  { id: 'welcome', title: 'Plan a boarding action',
    text: 'This is the Deploy page. You make five choices: the ship, how you get aboard, who goes, how they fight and how they get out. Then you launch and watch the mission play out. This tour takes about a minute.' },
  { id: 'summary', title: 'Your plan at a glance',
    text: 'This strip shows every choice you have made and stays pinned while you scroll. Tap any part of it to jump to that section.' },
  { id: 'ship', title: '1 · Pick a target ship',
    text: 'Each card is a ship you can board. The stars show how dangerous it is, the line under them shows who crews it, and the reward is what you earn for taking it. Click a card to choose it. Start with a one-star ship.',
    contract: 'This is a 72-Hour Contract: every commander boards the same ship and map for 72 hours, and your best score goes on the Ladder. "Cancel contract" goes back to picking your own ship.' },
  { id: 'intel', optional: true, title: 'Intel on the target',
    text: 'Your Intel Room scouts the ship you picked: who is aboard and, with upgrades, the optional objectives. Use it to choose the right Soldiers.' },
  { id: 'entry', title: '2 · Choose how you get aboard',
    text: 'The entry decides where your squad lands and how many Soldiers can go (the "Squad of up to" number). Some land right next to the objective, some are quiet, some hit hard. Click one to choose it.' },
  { id: 'presets', title: 'Saved squads',
    text: 'Once you have a squad you like, "Save this squad" keeps it with its formation. Click a saved squad to load it in one click, and "Manage" to rename, update or delete them.' },
  { id: 'squad', title: '3 · Choose who goes',
    text: 'These are the Soldiers who are fit to deploy. Click one to add them to the squad, click again to take them off. A full squad of mixed classes does best: a Medic gets Downed Soldiers back on their feet, a Breacher blows sealed doors. Wounded Soldiers can still go, but their injuries slow them down.' },
  { id: 'formation', title: 'Set the formation',
    text: 'Rows are the marching order: the front row goes first and takes the first shots, so put tough Soldiers there. Columns spread the squad out inside rooms. Drag a Soldier to another cell (or onto someone to swap), or click one and then click a cell. "Toughest first" sets it up for you.' },
  { id: 'tactic', title: '4 · Choose a tactic',
    text: 'The tactic is how the squad fights and when it gives up: each one says the casualty level at which the squad retreats. Careful tactics pull out sooner and bring more Soldiers home; bold ones keep fighting longer.' },
  { id: 'retreat', title: '5 · Plan the retreat',
    text: 'This is how the squad gets out when it retreats, either because casualties passed the tactic\'s limit or because the 90-second mission clock ran out. The clock pauses while anyone holds the bridge.' },
  { id: 'launch', title: 'Launch',
    text: 'When everything looks right, launch. The mission is fought at once and you watch it play out. Permadeath is on: a Soldier who goes Down can die on any ship, so bring a Medic and don\'t push your luck. You can replay this tour from the "Tutorial" button at the top of this page.' },
];
