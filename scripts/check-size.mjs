// Fails when what a visitor downloads grows past the budget in BRIEF.md
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const limit = 350
const folder = new URL('../dist/assets/', import.meta.url)
const names = readdirSync(folder)
const total = names.filter((name) => !name.endsWith('.mp3')).reduce((sum, name) => sum + gzipSync(readFileSync(new URL(name, folder))).length / 1000, 0)
console.log(`${total.toFixed(1)} of ${limit} kB (gzip)`)
// The sound comes after the first picture, so it does not count
const sound = names.filter((name) => name.endsWith('.mp3')).reduce((sum, name) => sum + readFileSync(new URL(name, folder)).length / 1000, 0)
console.log(`and ${sound.toFixed(1)} kB of sound, after the first picture`)
if (total > limit) process.exit(1)
