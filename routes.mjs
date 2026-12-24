import {paths} from "./build-rolls.mjs"
import {dirname} from "node:path"
import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises'

const home = await readFile('dist/index.html', 'utf8')
for (const roll of ['coco', 'fuzzy']) {
  await mkdir('dist/' + roll, {recursive:true})
  const html = roll === 'coco' ? home : home.replaceAll('Coco', 'Fuzzy')
    .replace('name="default-roll" content="coco"', 'name="default-roll" content="fuzzy"')
  await writeFile('dist/' + roll + '/index.html', html)
}
await copyFile('public/music.html', 'dist/music.html')
for (const path of paths) {
  await mkdir(dirname('dist/' + path), {recursive:true})
  await copyFile('.media/' + path, 'dist/' + path)
}
