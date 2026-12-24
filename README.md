# CrawlSpace: Point Mongo Homebrew

Over 1,800 pieces of community homebrew from the [Point Mongo](https://pointmongo.com) codex, ready to use in
[CrawlSpace](https://github.com/mythaell/CrawlSpace-Foundry-VTT) on Foundry VTT: mobs and bosses, races and classes,
skills and spells, gear, pets, traps, achievements, roll tables and more.

It's free. Every entry credits its creator and links to its page on Point Mongo, and the compendiums keep themselves
up to date.

## Install

You need Foundry VTT version 14 and the CrawlSpace system, version 0.9.9.56 or newer.

1. In Foundry's setup screen, open **Add-on Modules** and choose **Install Module**.
2. Paste this into **Manifest URL** and click **Install**:

   ```
   https://mythaell.github.io/CrawlSpace-Point-Mongo/module.json
   ```

3. Open your CrawlSpace world as the GM, go to **Game Settings → Manage Modules**, and turn on
   **CrawlSpace: Point Mongo Homebrew**.

The first time, give it a few seconds: it makes the compendiums and says when it's done.

## Use it

Open the **Compendium Packs** tab. Everything is in the **Point Mongo Homebrew** folder:

| Compendium | What's in it | Players see it |
| --- | --- | --- |
| Mobs & Bosses | Mobs, bosses and feral gods with stat blocks | No |
| NPCs | People to meet | No |
| Pets & Mounts | Companions for crawlers | Yes |
| Skills & Spells | Skills and spells | Yes |
| Races & Classes | Races and classes | Yes |
| Gear & Loot | Weapons, armor, jewelry, potions and other items | Yes |
| Achievements, Boxes & Traps | Achievements and traps | No |
| Buffs & Debuffs | Conditions | Yes |
| Roll Tables | Rollable tables, including 1000 Hobbies | No |
| Codex | Floors, neighborhoods, safe rooms, deities, sponsors, shows and an adventure | No |

- **Use an entry:** drag it onto a character sheet, a scene or your world's sidebar, as with any compendium.
- **Change an entry:** drag it into your world and edit that copy. The compendiums are locked, because updates replace
  what's in them.
- **Let players see a hidden compendium**, or hide one: right-click it and choose **Configure Ownership**.
- **See who made it:** the creator's credit and a **View on Point Mongo** link are at the bottom of every sheet. Copies
  keep both.

## Check an entry before you use it

These are homebrew entries, shown the way their authors wrote them.

- **Unfinished entries** say so at the bottom of the sheet, with what's missing. CrawlSpace's defaults stand in where a
  sheet needs a number, so look those over first.
- **Older entries** may carry a note that their numbers were written before the game's rules were published.
- **Effects written as text stay text.** Stats, damage and named bonuses are filled in for you. Something like "+2 to
  one firearm skill of your choice" is yours to apply.
- **Pets** with both an infant and an adult size start at the infant size.
- **Tokens** use plain icons. An entry's picture, when it has one, shows on its sheet.

Point Mongo entries aren't offered in the character builder or the loot generator yet.

## Updates

The catalog is read from Point Mongo once a day. Your world checks it when a GM opens the world, and every six hours
while it stays open. New entries appear, corrected ones change, and ones their authors withdrew are removed.

**Copies already in your game are never changed or deleted**, so a crawler keeps an item even if its entry goes away.

To check right away: **Game Settings → Configure Settings → CrawlSpace: Point Mongo Homebrew → Update Now**.

## If something's wrong

- **The compendiums don't appear:** make sure the module is on and that you're logged in as a GM, then use **Update
  Now**.
- **"The Point Mongo compendiums couldn't be updated":** your computer couldn't reach the catalog. What you have keeps
  working, and it tries again later.
- **A compendium was deleted:** it comes back the next time the world opens, or with **Update Now**.
- **An entry came out wrong in Foundry:** [open an issue](https://github.com/mythaell/CrawlSpace-Point-Mongo/issues)
  with its name.
- **The entry itself has a mistake:** tell [Point Mongo](https://pointmongo.com). The fix reaches your game by itself.

## Credits

The homebrew belongs to the people who wrote it and shared it through [Point Mongo](https://pointmongo.com), which is
also where to [suggest your own](https://pointmongo.com/suggest). Point Mongo accepts only human-made entries,
and this module adds no writing of its own to them.

The module's code is under the [CrawlSpace Community License](LICENSE). To work on it, see
[Development](docs/DEVELOPMENT.md).
