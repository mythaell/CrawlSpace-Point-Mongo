import assert from 'node:assert/strict'
import { test } from 'node:test'
import { convertEntry } from '../src/convert-entry.ts'
import { statAdjustment } from '../src/mapper/stat-adjustment.ts'
import { cleanHtml, damageFormula, line } from '../src/written.ts'
import { entries } from './fixture.mjs'

const make = (id, extra) => convertEntry({ ...entries().find((entry) => entry.id === id), ...extra })

test('only plain formatting gets through', () => {
  assert.equal(cleanHtml('<p onclick="x()">Hi <a href="javascript:x">you</a><script>bad()</script><img src=x onerror=y> 3 < 4</p>'), '<p>Hi you 3 &lt; 4</p>')
  assert.ok(!/<(img|script|iframe|svg)/i.test(cleanHtml('<iframe src=x><svg/onload=x><scr<script>ipt>x</script><img src=x onerror=x')))
})

test("an author's own angle brackets stay, tags don't", () => {
  assert.equal(line('Radius is <caster level> miles'), 'Radius is <caster level> miles')
  assert.equal(line('<b>Bold</b><img src=x onerror=y><script>x</script>'), 'Boldx')
})

test('damage text becomes a roll only when it opens with dice', () => {
  const cases = { '1d6 + DEX Mod Piercing': '1d6+DEX', '1d8 + INT Mod (Poison).': '1d8+INT', '1D4+Str': '1d4+STR', '7d6+Fx2': '7d6+F*2', '1d6+Str, 5ft': '1d6+STR', 'See Description': '', 'Heal 1d2 Health Bar slots': '', "+1d6 bonus damage to your weapon's Attack.": '', None: '', '1d12 + 4': '1d12+4' }
  for (const [text, formula] of Object.entries(cases)) assert.equal(damageFormula(text), formula, text)
})

test('stat bonuses are read however they are phrased, and choices are not', () => {
  assert.deepEqual(statAdjustment('+10 to Dexterity'), { stat: 'dex', value: 10 })
  assert.deepEqual(statAdjustment('\\+3 Charisma'), { stat: 'cha', value: 3 })
  assert.deepEqual(statAdjustment('+4 Int (4pts)'), { stat: 'int', value: 4 })
  assert.equal(statAdjustment('Charisma: +2 or +3'), undefined)
})

test('fields without a place on the sheet are listed in the text', () => {
  const { doc } = make(7, { stats: { slot: 'Head', tier: 'Legendary', cooldown: '2 hours', charges: 'n/a', effects: ['Looks smart & big.'], limitations: 'Only on Tuesdays.' } })
  const text = doc.system.description
  for (const part of ['Tier:</strong> Legendary', 'Cooldown:</strong> 2 hours', 'Looks smart &amp; big.', 'Only on Tuesdays.']) assert.ok(text.includes(part), part)
  assert.ok(!text.includes('Charges'))
  assert.ok(make(9, { stats: { prerequisites: 'Already a Dog' } }).doc.system.description.includes('Already a Dog'))
})

test("an entry's kind beats its tags, and gear that isn't worn isn't equipment", () => {
  assert.equal(make(6, { tags: ['buff', 'debuff'] }).pack, 'abilities')
  assert.equal(make(7, { stats: { itemType: 'Book' } }).doc.type, 'loot')
  assert.equal(make(7, { stats: { itemType: 'Hat' } }).doc.system.slot, 'head')
  const blade = make(7, { category: 'magical-weapons', stats: { itemType: 'Dagger', weaponSkill: 'Dagger' } }).doc
  assert.deepEqual([blade.type, blade.system.skill], ['weapon', 'Dagger'])
  assert.equal(make(13, { category: 'boroughs' }).pack, 'codex')
  assert.equal(make(13, { category: 'adventures', kind: 'adventure', stats: { areas: [{ id: 'a', name: 'Lobby', leadsTo: ['b'] }, { id: 'b', name: 'Stage', description: 'Dark.' }] } }).pack, 'codex')
})

test('named grants are applied, choices stay in the text', () => {
  const { doc } = make(10, { stats: { skillBonuses: ['+2 Dodge', '+2 to one Firearm skill', '+3 to an attack skill of your choice', '+2 Cooking (4pts)'] } })
  assert.deepEqual(doc.system.skillBonuses.map((grant) => [grant.name, grant.ranks]), [['Dodge', 2], ['Cooking', 2]])
  assert.ok(doc.system.description.includes('+2 to one Firearm skill'))
})

test('pets keep their abilities and attacks', () => {
  const { system } = make(4, { kind: 'pet', creature: null, attacks: null, stats: { infantSize: 1, adultSize: 4, abilities: ['Swim 60ft'], attacks: [{ name: 'Swipe', as: 'Back Claw', damageType: 'Slashing' }], level15: 'Grows up.' } }).doc
  assert.equal(system.size, '1')
  assert.equal(system.abilities[0].name, 'Swim 60ft')
  assert.deepEqual([system.attacks[0].name, system.attacks[0].notes], ['Swipe', 'As Back Claw.'])
  assert.ok(system.description.includes('Grows up.'))
})
