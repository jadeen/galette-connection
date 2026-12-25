import fs from 'fs';import{build}from'esbuild';const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2022'});
const map=fs.readFileSync('data/map.json','utf8'),js=r.outputFiles[0].text.replace(/<\/script/g,'<\\/script');
fs.writeFileSync('galette-connexion.html',fs.readFileSync('src/page.html','utf8').replace('<!--JS-->',()=>`<script>window.MAP=${map}</script><script>${js}</script>`));console.log((fs.statSync('galette-connexion.html').size/1e6).toFixed(2)+' Mo');
